import { randomUUID } from 'crypto';
import axios from 'axios';
import { strToU8, zipSync } from 'fflate';
import {
  MiniAppStatus,
  MiniAppVersionStatus,
} from '@project/shared-types';
import {
  createE2ETestContext,
  E2ETestContext,
} from '../support/test-harness';

async function uploadZipBundleToMinio(
  ctx: E2ETestContext,
  accessToken: string,
  files: Record<string, string>,
): Promise<string> {
  const encodedFiles: Record<string, Uint8Array> = {};
  for (const [name, content] of Object.entries(files)) {
    encodedFiles[name] = strToU8(content);
  }
  const zipBytes = Buffer.from(zipSync(encodedFiles));

  const presignRes = await ctx.http.post(
    '/api/storage/upload-url',
    {
      category: 'miniapps',
      filename: `bundle-${randomUUID().slice(0, 8)}.zip`,
      mimeType: 'application/zip',
      fileSize: zipBytes.byteLength,
    },
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (presignRes.status !== 201) {
    throw new Error(
      `Failed to get MinIO presigned URL (${presignRes.status}): ${JSON.stringify(presignRes.data)}`,
    );
  }

  const { assetId, uploadUrl } = presignRes.data as {
    assetId: string;
    uploadUrl: string;
  };

  const putRes = await axios.put(uploadUrl, zipBytes, {
    headers: { 'Content-Type': 'application/zip' },
    validateStatus: () => true,
  });
  if (putRes.status < 200 || putRes.status >= 300) {
    throw new Error(
      `MinIO PUT upload failed (${putRes.status}): ${JSON.stringify(putRes.data)}`,
    );
  }

  return assetId;
}

async function waitForVersionTerminalStatus(
  ctx: E2ETestContext,
  developerToken: string,
  appId: string,
  version: string,
): Promise<{
  status: string;
  rejectionReason: string | null;
  bundleSha256: string | null;
}> {
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    const res = await ctx.http.get(
      `/v1/miniapps/developer/apps/${appId}/versions`,
      {
        headers: { Authorization: `Bearer ${developerToken}` },
      },
    );
    const match = (
      res.data as Array<{
        version: string;
        status: string;
        rejectionReason: string | null;
        bundleSha256: string | null;
      }>
    )?.find((v) => v.version === version);

    if (match && match.status !== MiniAppVersionStatus.VALIDATING) {
      return match;
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(
    `Timed out waiting for MiniApp [${appId}@${version}] validation`,
  );
}

describe('Mini-App Platform Lifecycle, MinIO Bundle Signing & Bridge Scopes (e2e)', () => {
  let ctx: E2ETestContext;

  beforeAll(async () => {
    ctx = await createE2ETestContext();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('rejects unsafe bundles with eval() and signs/publishes valid bundles for scoped launch & consent revocation', async () => {
    const suffix = randomUUID().slice(0, 8);
    const developer = await ctx.createTestUser({
      displayName: `Dev ${suffix}`,
    });
    const consumer = await ctx.createTestUser({
      displayName: `Consumer ${suffix}`,
      initialBalanceMinor: BigInt(30_000_000), // 30.000000 USDC
    });
    const recipient = await ctx.createTestUser({
      displayName: `Recipient ${suffix}`,
    });

    const slug = `split-bill-${suffix}`;

    // 1. Register Mini App as draft
    const registerRes = await ctx.http.post(
      '/v1/miniapps/developer/apps',
      {
        slug,
        name: `Split Bill ${suffix}`,
        tagline: 'Split dinner tabs instantly',
        description: 'Peer-to-peer bill splitting mini app',
        category: 'finance',
        requestedScopes: ['wallet:read', 'finance:pay'],
      },
      {
        headers: { Authorization: `Bearer ${developer.accessToken}` },
      },
    );
    expect(registerRes.status).toBe(201);
    const appId: string = registerRes.data.id;
    expect(registerRes.data.status).toBe(MiniAppStatus.DRAFT);

    // 2. Upload malicious .zip containing eval() -> BundleValidatorProcessor must REJECT
    const badAssetId = await uploadZipBundleToMinio(
      ctx,
      developer.accessToken,
      {
        'manifest.json': JSON.stringify({
          appId,
          name: `Split Bill ${suffix}`,
          version: '0.1.0',
          entryPoint: 'index.html',
          scopes: ['wallet:read'],
        }),
        'index.html':
          '<!doctype html><html><body><script>eval("alert(1)")</script></body></html>',
      },
    );

    const badSubmitRes = await ctx.http.post(
      `/v1/miniapps/developer/apps/${appId}/versions`,
      {
        version: '0.1.0',
        bundleAssetId: badAssetId,
        releaseNotes: 'Unsafe test build',
      },
      {
        headers: { Authorization: `Bearer ${developer.accessToken}` },
      },
    );
    expect(badSubmitRes.status).toBe(201);

    const rejectedVersion = await waitForVersionTerminalStatus(
      ctx,
      developer.accessToken,
      appId,
      '0.1.0',
    );
    expect(rejectedVersion.status).toBe(MiniAppVersionStatus.REJECTED);
    expect(rejectedVersion.rejectionReason).toContain('eval() usage');

    // 3. Upload clean .zip bundle -> BundleValidatorProcessor signs & PUBLISHES
    const goodAssetId = await uploadZipBundleToMinio(
      ctx,
      developer.accessToken,
      {
        'manifest.json': JSON.stringify({
          appId,
          name: `Split Bill ${suffix}`,
          version: '1.0.0',
          entryPoint: 'index.html',
          scopes: ['wallet:read', 'finance:pay'],
        }),
        'index.html':
          '<!doctype html><html><body><h1>Split Bill Ready</h1></body></html>',
      },
    );

    const goodSubmitRes = await ctx.http.post(
      `/v1/miniapps/developer/apps/${appId}/versions`,
      {
        version: '1.0.0',
        bundleAssetId: goodAssetId,
        releaseNotes: 'Initial production release',
      },
      {
        headers: { Authorization: `Bearer ${developer.accessToken}` },
      },
    );
    expect(goodSubmitRes.status).toBe(201);

    const publishedVersion = await waitForVersionTerminalStatus(
      ctx,
      developer.accessToken,
      appId,
      '1.0.0',
    );
    expect(publishedVersion.status).toBe(MiniAppVersionStatus.PUBLISHED);
    expect(publishedVersion.bundleSha256).toHaveLength(64);

    // Verify app transitioned to ACTIVE and appears in catalog
    const appRes = await ctx.http.get(`/v1/miniapps/${appId}`, {
      headers: { Authorization: `Bearer ${consumer.accessToken}` },
    });
    expect(appRes.status).toBe(200);
    expect(appRes.data.status).toBe(MiniAppStatus.ACTIVE);
    expect(appRes.data.latestVersion).toBe('1.0.0');

    // 4. Consumer grants consent & launches Mini App
    const grantRes = await ctx.http.post(
      `/v1/miniapps/${appId}/grant`,
      {
        scopes: ['wallet:read', 'finance:pay'],
      },
      {
        headers: { Authorization: `Bearer ${consumer.accessToken}` },
      },
    );
    expect(grantRes.status).toBe(200);
    expect(grantRes.data.grantedScopes).toEqual([
      'wallet:read',
      'finance:pay',
    ]);

    const launchRes = await ctx.http.post(
      `/v1/miniapps/${appId}/launch`,
      {},
      {
        headers: { Authorization: `Bearer ${consumer.accessToken}` },
      },
    );
    expect(launchRes.status).toBe(200);
    expect(launchRes.data.bundleSha256).toBe(publishedVersion.bundleSha256);
    expect(launchRes.data.manifestSignature).toBeTruthy();
    expect(launchRes.data.signingPublicKey).toContain('BEGIN PUBLIC KEY');
    expect(launchRes.data.grantedScopes).toEqual([
      'wallet:read',
      'finance:pay',
    ]);

    const scopedToken: string = launchRes.data.scopedAccessToken;

    // 5. Mini App scoped token can read wallet balance & execute scoped transfer
    const walletRes = await ctx.http.get('/v1/finance/wallet', {
      headers: { Authorization: `Bearer ${scopedToken}` },
    });
    expect(walletRes.status).toBe(200);
    expect(walletRes.data.balances[0].available).toBe('30000000');

    const payKey = `miniapp_pay_${randomUUID()}`;
    const payRes = await ctx.http.post(
      '/v1/finance/transfers',
      {
        recipient: recipient.user.id,
        currency: 'USDC',
        amount: '5000000', // 5.000000 USDC
        memo: 'Dinner split',
        idempotencyKey: payKey,
      },
      {
        headers: {
          Authorization: `Bearer ${scopedToken}`,
          'Idempotency-Key': payKey,
        },
      },
    );
    expect(payRes.status).toBe(200);
    expect(payRes.data.amount).toBe('5000000');

    // 6. Consumer revokes consent -> re-launch yields empty scopes & wallet access is blocked (403)
    const revokeRes = await ctx.http.delete(`/v1/miniapps/${appId}/grant`, {
      headers: { Authorization: `Bearer ${consumer.accessToken}` },
    });
    expect(revokeRes.status).toBe(204);

    const postRevokeLaunch = await ctx.http.post(
      `/v1/miniapps/${appId}/launch`,
      {},
      {
        headers: { Authorization: `Bearer ${consumer.accessToken}` },
      },
    );
    expect(postRevokeLaunch.status).toBe(200);
    expect(postRevokeLaunch.data.grantedScopes).toEqual([]);

    const blockedWalletRes = await ctx.http.get('/v1/finance/wallet', {
      headers: {
        Authorization: `Bearer ${postRevokeLaunch.data.scopedAccessToken}`,
      },
    });
    expect(blockedWalletRes.status).toBe(403);
  }, 25_000);
});
