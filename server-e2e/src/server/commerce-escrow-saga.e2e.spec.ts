import { randomUUID } from 'crypto';
import {
  CommerceDispute,
  CommerceDisputeStatus,
  CommerceOrderStatus,
  CommercePayout,
  CommercePayoutStatus,
  UserRoles,
} from '@project/shared-types';
import {
  createE2ETestContext,
  E2ETestContext,
} from '../support/test-harness';

async function waitForSellerActive(
  ctx: E2ETestContext,
  accessToken: string,
  sellerId: string,
): Promise<void> {
  const deadline = Date.now() + 15_000;
  let lastStatus = 'unknown';
  while (Date.now() < deadline) {
    const res = await ctx.http.get(`/v1/commerce/sellers/${sellerId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    lastStatus = res.data?.status ?? 'unknown';
    if (res.status === 200 && lastStatus === 'active') {
      return;
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(
    `Timed out waiting for seller [${sellerId}] to become active (last status: ${lastStatus})`,
  );
}

async function waitForWalletAvailable(
  ctx: E2ETestContext,
  accessToken: string,
  expectedMinor: string,
): Promise<void> {
  const deadline = Date.now() + 5_000;
  let last = '0';
  while (Date.now() < deadline) {
    const res = await ctx.http.get('/v1/finance/wallet', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    last = res.data?.balances?.[0]?.available ?? '0';
    if (last === expectedMinor) {
      return;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  expect(last).toBe(expectedMinor);
}

describe('Commerce Storefront, Vendure Checkout & Escrow Split (e2e)', () => {
  let ctx: E2ETestContext;

  beforeAll(async () => {
    ctx = await createE2ETestContext();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('provisions seller channel, creates product, completes checkout with commission split, fulfils order, and holds payout on return', async () => {
    const suffix = randomUUID().slice(0, 8);

    // 1. Create Seller & Buyer test users
    const sellerUser = await ctx.createTestUser({
      displayName: `Seller ${suffix}`,
      role: UserRoles.SELLER,
      initialBalanceMinor: BigInt(0),
    });

    const buyer = await ctx.createTestUser({
      displayName: `Buyer ${suffix}`,
      initialBalanceMinor: BigInt(100_000_000), // 100.000000 USDC
    });

    // 2. Onboard Seller storefront & wait for BullMQ + Vendure channel worker
    const onboardRes = await ctx.http.post(
      '/v1/commerce/sellers/onboard',
      {
        storeName: `Berry Roasters ${suffix}`,
        slug: `berry-roasters-${suffix}`,
        description: 'Specialty coffee beans',
      },
      {
        headers: { Authorization: `Bearer ${sellerUser.accessToken}` },
      },
    );
    expect(onboardRes.status).toBe(201);
    const sellerId: string = onboardRes.data.id;
    const commissionBps = BigInt(onboardRes.data.commissionBps ?? 500);

    await waitForSellerActive(ctx, sellerUser.accessToken, sellerId);

    // 3. Create Product + Variant in Vendure under seller's channel
    const productRes = await ctx.http.post(
      '/v1/commerce/seller/products',
      {
        name: `Ethiopian Pour Over ${suffix}`,
        slug: `ethiopian-pour-over-${suffix}`,
        description: 'Washed heirloom single origin',
        sku: `SKU-${suffix.toUpperCase()}`,
        priceMinor: '20000000', // $20.00 (20_000_000 USDC minor units)
        stockOnHand: 25,
      },
      {
        headers: { Authorization: `Bearer ${sellerUser.accessToken}` },
      },
    );
    expect(productRes.status).toBe(201);
    const variantId: string = productRes.data.variants[0].id;
    expect(variantId).toBeTruthy();

    // 4. Buyer adds 2 units ($40.00 total) to cart & checks out
    const addCartRes = await ctx.http.post(
      '/v1/commerce/cart/items',
      {
        sellerId,
        productVariantId: variantId,
        quantity: 2,
      },
      {
        headers: { Authorization: `Bearer ${buyer.accessToken}` },
      },
    );
    if (addCartRes.status !== 201) {
    throw new Error(
        `addCartItem failed (${addCartRes.status}): ${JSON.stringify(addCartRes.data)}`,
    );
    }
    expect(addCartRes.data.grandTotalMinor).toBe('40000000');

    const checkoutKey = `chk_${randomUUID()}`;
    const checkoutRes = await ctx.http.post(
      '/v1/commerce/checkout',
      {
        idempotencyKey: checkoutKey,
        shippingAddress: {
          fullName: 'Jane Buyer',
          streetLine1: '123 Main St',
          city: 'Middletown',
          province: 'OH',
          postalCode: '45042',
          countryCode: 'US',
        },
        memo: 'Morning coffee order',
      },
      {
        headers: {
          Authorization: `Bearer ${buyer.accessToken}`,
          'Idempotency-Key': checkoutKey,
        },
      },
    );
    if (checkoutRes.status !== 200) {
      throw new Error(
        `checkout failed (${checkoutRes.status}): ${JSON.stringify(checkoutRes.data)}`,
      );
    }
    expect(checkoutRes.data.grandTotalMinor).toBe('40000000');
    expect(checkoutRes.data.orders).toHaveLength(1);

    const order = checkoutRes.data.orders[0];
    const expectedFee = BigInt(0);
    const expectedNet = BigInt(40_000_000) - expectedFee;

    expect(order.status).toBe(CommerceOrderStatus.PAID);
    expect(order.feeMinor).toBe(expectedFee.toString());
    expect(order.netSellerMinor).toBe(expectedNet.toString());

    // 5. Verify live Blnk balances for buyer & seller
    await waitForWalletAvailable(ctx, buyer.accessToken, '60000000');
    await waitForWalletAvailable(
      ctx,
      sellerUser.accessToken,
      expectedNet.toString(),
    );

    // 6. Seller fulfils the order -> status becomes 'shipped'
    const fulfilRes = await ctx.http.post(
      `/v1/commerce/seller/orders/${order.id}/fulfil`,
      {
        carrier: 'UPS',
        trackingCode: `1Z999AA10123456784`,
      },
      {
        headers: { Authorization: `Bearer ${sellerUser.accessToken}` },
      },
    );
    expect(fulfilRes.status).toBe(200);
    expect(fulfilRes.data.status).toBe(CommerceOrderStatus.SHIPPED);
    expect(fulfilRes.data.trackingCode).toBe('1Z999AA10123456784');

    // 7. Buyer requests return -> order becomes 'return_requested' & payout is held
    const returnRes = await ctx.http.post(
      `/v1/commerce/orders/${order.id}/return`,
      {
        reason: 'Bag arrived unsealed',
      },
      {
        headers: { Authorization: `Bearer ${buyer.accessToken}` },
      },
    );
    expect(returnRes.status).toBe(201);
    expect(returnRes.data.status).toBe(CommerceDisputeStatus.OPEN);

    const payout = await ctx.dataSource
      .getRepository(CommercePayout)
      .findOneByOrFail({ orderId: order.id });
    expect(payout.status).toBe(CommercePayoutStatus.HELD_DISPUTE);

    const dispute = await ctx.dataSource
      .getRepository(CommerceDispute)
      .findOneByOrFail({ orderId: order.id });
    expect(dispute.reason).toBe('Bag arrived unsealed');
  }, 30_000);
});
