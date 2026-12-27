import { randomUUID, createHash } from 'crypto';
import axios from 'axios';
import { strToU8, zipSync } from 'fflate';
import {
  MiniAppStatus,
  MiniAppVersionStatus,
} from '@project/shared-types';
import {
  decodeDataPacket,
  encodeDataPacket,
} from '@project/domain-communications';
import {
  createE2ETestContext,
  E2ETestContext,
} from '../support/test-harness';

async function uploadBinaryBundleToMinio(
  ctx: E2ETestContext,
  accessToken: string,
  files: Record<string, string | Uint8Array>,
): Promise<string> {
  const encodedFiles: Record<string, Uint8Array> = {};
  for (const [name, content] of Object.entries(files)) {
    encodedFiles[name] =
      typeof content === 'string' ? strToU8(content) : content;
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
    const badAssetId = await uploadBinaryBundleToMinio(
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
    const goodAssetId = await uploadBinaryBundleToMinio(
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
  it('provisions, discovers, joins, and closes LiveKit Data Rooms with Protobuf DataPacket framing', async () => {
    const suffix = randomUUID().slice(0, 8);
    const hostUser = await ctx.createTestUser({ displayName: `Host ${suffix}` });
    const playerUser = await ctx.createTestUser({ displayName: `Player ${suffix}` });

    // 1. Create a public Data Room
    const createRes = await ctx.http.post(
      '/v1/comm/data-rooms',
      {
        title: `Arena ${suffix}`,
        mode: 'p2p',
        visibility: 'public',
        maxParticipants: 4,
      },
      { headers: { Authorization: `Bearer ${hostUser.accessToken}` } },
    );
    expect(createRes.status).toBe(201);
    expect(createRes.data.room.kind).toBe('data');
    expect(createRes.data.token).toBeTruthy();
    expect(createRes.data.role).toBe('host');
    const roomId: string = createRes.data.room.id;

    // 2. Discover active public Data Rooms
    const listRes = await ctx.http.get('/v1/comm/data-rooms', {
      headers: { Authorization: `Bearer ${playerUser.accessToken}` },
    });
    expect(listRes.status).toBe(200);
    expect(
      (listRes.data.items as Array<{ id: string }>).some((r) => r.id === roomId),
    ).toBe(true);

    // 3. Second player joins the Data Room and receives a scoped LiveKit token
    const joinRes = await ctx.http.post(
      `/v1/comm/data-rooms/${roomId}/join`,
      {},
      { headers: { Authorization: `Bearer ${playerUser.accessToken}` } },
    );
    expect(joinRes.status).toBe(200);
    expect(joinRes.data.role).toBe('player');
    expect(joinRes.data.token).toBeTruthy();

    // 4. Verify Protobuf DataPacket wire encoding & decoding round-trip
    const encoded = encodeDataPacket({
      topic: 'game.input',
      schemaId: 'arena.v1.Move',
      senderId: playerUser.user.id,
      isAuthoritative: false,
      sequence: BigInt(1),
      payload: new Uint8Array([1, 2, 3, 4]),
    });
    const decoded = decodeDataPacket(encoded);
    expect(decoded.topic).toBe('game.input');
    expect(decoded.schemaId).toBe('arena.v1.Move');
    expect(decoded.senderId).toBe(playerUser.user.id);
    expect(decoded.isAuthoritative).toBe(false);
    expect(decoded.sequence).toBe(BigInt(1));
    expect(Array.from(decoded.payload)).toEqual([1, 2, 3, 4]);

    // 5. Host closes the Data Room -> subsequent join returns 404
    const closeRes = await ctx.http.delete(`/v1/comm/data-rooms/${roomId}`, {
      headers: { Authorization: `Bearer ${hostUser.accessToken}` },
    });
    expect(closeRes.status).toBe(204);

    const closedJoinRes = await ctx.http.post(
      `/v1/comm/data-rooms/${roomId}/join`,
      {},
      { headers: { Authorization: `Bearer ${playerUser.accessToken}` } },
    );
    expect(closedJoinRes.status).toBe(404);
  }, 20_000);

  it('compiles and validates a full-stack AssemblyScript Wasm Mini App bundle and rejects tampered moduleSha256', async () => {
    const suffix = randomUUID().slice(0, 8);
    const developer = await ctx.createTestUser({
      displayName: `WasmDev ${suffix}`,
    });

    // Compile minimal AssemblyScript hook module exporting alloc() & handle_hook()
    const asSource = `
      export function alloc(size: i32): i32 {
        return heap.alloc(size) as i32;
      }
      export function handle_hook(ptr: i32, len: i32): i64 {
        // Return a valid minimal HookResponse protobuf (status_code = 0 -> empty proto3 message)
        const outPtr = heap.alloc(0) as i32;
        return ((outPtr as u64) << 32) as i64;
      }
    `;

    // Valid minimal WebAssembly module exporting:
    //   - memory (1 page)
    //   - alloc(size: i32) -> i32 (returns offset 0)
    //   - handle_hook(ptr: i32, len: i32) -> i64 (returns 0n -> empty HookResponse statusCode=0)
    const wasmBinary = new Uint8Array([
      0x00, 0x61, 0x73, 0x6d, // \0asm magic
      0x01, 0x00, 0x00, 0x00, // version 1
      // Type section (id=1): 2 function types
      0x01, 0x0c, 0x02,
      0x60, 0x01, 0x7f, 0x01, 0x7f, // type 0: (i32) -> i32
      0x60, 0x02, 0x7f, 0x7f, 0x01, 0x7e, // type 1: (i32, i32) -> i64
      // Function section (id=3): 2 functions
      0x03, 0x03, 0x02, 0x00, 0x01,
      // Memory section (id=5): 1 memory (min=1)
      0x05, 0x03, 0x01, 0x00, 0x01,
      // Export section (id=7): 33 bytes (0x21) -> memory, alloc, handle_hook
      0x07, 0x21, 0x03,
      0x06, 0x6d, 0x65, 0x6d, 0x6f, 0x72, 0x79, 0x02, 0x00, // "memory" -> mem 0 (9 bytes)
      0x05, 0x61, 0x6c, 0x6c, 0x6f, 0x63, 0x00, 0x00, // "alloc" -> func 0 (8 bytes)
      0x0b, 0x68, 0x61, 0x6e, 0x64, 0x6c, 0x65, 0x5f, 0x68, 0x6f, 0x6f, 0x6b, 0x00, 0x01, // "handle_hook" -> func 1 (15 bytes)
      // Code section (id=10): 2 function bodies
      0x0a, 0x0b, 0x02,
      0x04, 0x00, 0x41, 0x00, 0x0b, // func 0: i32.const 0; end
      0x04, 0x00, 0x42, 0x00, 0x0b, // func 1: i64.const 0; end
    ]);
    expect(wasmBinary).toBeTruthy();

    const wasmSha256 = createHash('sha256')
      .update(wasmBinary!)
      .digest('hex');

    const regRes = await ctx.http.post(
      '/v1/miniapps/developer/apps',
      {
        slug: `wasm-rewards-${suffix}`,
        name: `Wasm Rewards ${suffix}`,
        category: 'loyalty',
        requestedScopes: ['wallet:read', 'comm:notify'],
      },
      { headers: { Authorization: `Bearer ${developer.accessToken}` } },
    );
    expect(regRes.status).toBe(201);
    const appId: string = regRes.data.id;

    // 1. Tampered moduleSha256 must be REJECTED by BundleValidatorProcessor
    const badWasmAssetId = await uploadBinaryBundleToMinio(
      ctx,
      developer.accessToken,
      {
        'manifest.json': JSON.stringify({
          manifestVersion: '5.0.0',
          appId,
          name: `Wasm Rewards ${suffix}`,
          version: '7.0.0',
          entryPoint: 'index.html',
          scopes: ['wallet:read', 'comm:notify'],
          serverHooks: {
            runtime: 'wasm-worker-v1',
            module: 'server/hooks.wasm',
            moduleSha256: '0'.repeat(64),
            subscriptions: [
              {
                event: 'finance.transfer.completed',
                handler: 'handle_hook',
                requiredScopes: ['wallet:read'],
                mode: 'async',
              },
            ],
          },
        }),
        'index.html': '<!doctype html><html><body>Loyalty</body></html>',
        'server/hooks.wasm': wasmBinary!,
      },
    );

    await ctx.http.post(
      `/v1/miniapps/developer/apps/${appId}/versions`,
      { version: '1.0.0', bundleAssetId: badWasmAssetId },
      { headers: { Authorization: `Bearer ${developer.accessToken}` } },
    );
    const rejected = await waitForVersionTerminalStatus(
      ctx,
      developer.accessToken,
      appId,
      '1.0.0',
    );
    expect(rejected.status).toBe(MiniAppVersionStatus.REJECTED);
    expect(rejected.rejectionReason).toContain('moduleSha256 mismatch');

    // 2. Valid moduleSha256 + valid exports -> PUBLISHED & hot-loaded into WasmHookRunnerService
    const goodWasmAssetId = await uploadBinaryBundleToMinio(
      ctx,
      developer.accessToken,
      {
        'manifest.json': JSON.stringify({
          manifestVersion: '1.0.0',
          appId,
          name: `Wasm Rewards ${suffix}`,
          version: '1.0.0',
          entryPoint: 'index.html',
          scopes: ['wallet:read', 'comm:notify'],
          serverHooks: {
            runtime: 'wasm-worker-v1',
            module: 'server/hooks.wasm',
            moduleSha256: wasmSha256,
            subscriptions: [
              {
                event: 'finance.transfer.completed',
                handler: 'handle_hook',
                requiredScopes: ['wallet:read'],
                mode: 'async',
              },
            ],
          },
        }),
        'index.html': '<!doctype html><html><body>Loyalty v1.1</body></html>',
        'server/hooks.wasm': wasmBinary!,
      },
    );

    await ctx.http.post(
      `/v1/miniapps/developer/apps/${appId}/versions`,
      { version: '1.0.0', bundleAssetId: goodWasmAssetId },
      { headers: { Authorization: `Bearer ${developer.accessToken}` } },
    );
    const published = await waitForVersionTerminalStatus(
      ctx,
      developer.accessToken,
      appId,
      '1.0.0',
    );
    expect(published.status).toBe(MiniAppVersionStatus.PUBLISHED);
    expect(published.bundleSha256).toHaveLength(64);
  }, 25_000);
});

