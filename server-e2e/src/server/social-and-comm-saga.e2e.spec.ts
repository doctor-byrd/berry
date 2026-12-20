import { createHmac, randomUUID } from 'crypto';
import * as jwt from 'jsonwebtoken';
import { NestJwtClaims, User, UserRoles } from '@project/shared-types';
import {
  createE2ETestContext,
  E2ETestContext,
} from '../support/test-harness';

async function provisionFullStackUser(ctx: E2ETestContext): Promise<{
  user: User;
  accessToken: string;
}> {
  const suffix = randomUUID().slice(0, 8);
  const authentikSub = `ak_sc_${randomUUID()}`;
  const email = `sc_${suffix}@test.berry.app`;

  const rawBody = JSON.stringify({
    event_id: `evt_sc_${randomUUID()}`,
    action: 'user_created',
    user: {
      sub: authentikSub,
      email,
      username: `sc_${suffix}`,
      name: `SocialComm ${suffix}`,
      is_active: true,
      attributes: { kyc_tier: 1 },
    },
  });

  const secret = process.env.IDENTITY_WEBHOOK_SECRET ?? 'dev_webhook_secret';
  const sig = `sha256=${createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex')}`;

  const res = await ctx.http.post('/v1/identity/webhooks/authentik', rawBody, {
    headers: {
      'Content-Type': 'application/json',
      'X-Authentik-Signature': sig,
    },
  });
  if (res.status !== 200) {
    throw new Error(
      `Webhook provisioning failed (${res.status}): ${JSON.stringify(res.data)}`,
    );
  }

  const user = await ctx.dataSource
    .getRepository(User)
    .findOneByOrFail({ authentikSub });

  const jwtSecret = process.env.JWT_SECRET ?? 'FOO_BAR';
  const claims: NestJwtClaims = {
    sub: user.id,
    sid: randomUUID(),
    role: UserRoles.USER,
    kycTier: 1,
    scopes: ['*'],
  };
  const accessToken = jwt.sign(claims, jwtSecret, { expiresIn: '15m' });

  const deadline = Date.now() + 20_000;
  while (deadline >= Date.now()) {
    const statusRes = await ctx.http.get('/v1/identity/provisioning-status', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (statusRes.status === 200 && statusRes.data) {
      const state = statusRes.data as {
        status?: string;
        overallStatus?: string;
        services?: Record<string, { status?: string }>;
      };
      const status = String(state.status ?? state.overallStatus ?? '');
      const services = state.services;
      const allReady =
        status === 'active' ||
        status === 'completed' ||
        (services !== undefined &&
          Object.values(services).length !== 0 &&
          Object.values(services).every(
            (s) => s.status === 'ready' || s.status === 'completed',
          ));

      if (allReady) {
        return { user, accessToken };
      }
    }
    await new Promise((r) => setTimeout(r, 200));
  }

  throw new Error(`Timed out waiting for user [${user.id}] provisioning`);
}

describe('Social (Pleroma + FalkorDB) & Communications (ejabberd + LiveKit) (e2e)', () => {
  let ctx: E2ETestContext;

  beforeAll(async () => {
    ctx = await createE2ETestContext();
  });

  afterAll(async () => {
    await ctx.close();
  });

  it('creates Pleroma posts, follows users in FalkorDB, reads feed, and creates ejabberd rooms + LiveKit calls', async () => {
    const alice = await provisionFullStackUser(ctx);
    const bob = await provisionFullStackUser(ctx);

    // 1. Social profile & post creation in Pleroma
    const aliceSocialRes = await ctx.http.get('/v1/social/me', {
      headers: { Authorization: `Bearer ${alice.accessToken}` },
    });
    expect(aliceSocialRes.status).toBe(200);
    expect(aliceSocialRes.data.userId).toBe(alice.user.id);

    const postText = `Hello Berry SuperApp ${randomUUID().slice(0, 6)}! #berry`;
    const createPostRes = await ctx.http.post(
      '/v1/social/posts',
      {
        content: postText,
        visibility: 'public',
      },
      {
        headers: { Authorization: `Bearer ${alice.accessToken}` },
      },
    );
    expect(createPostRes.status).toBe(201);
    const postId: string = createPostRes.data.id;
    expect(createPostRes.data.content).toContain('Hello Berry SuperApp');

    // 2. Bob follows Alice (FalkorDB graph + Pleroma follow) & sees Alice's post in feed
    const followRes = await ctx.http.post(
      `/v1/social/profiles/${alice.user.id}/follow`,
      {},
      {
        headers: { Authorization: `Bearer ${bob.accessToken}` },
      },
    );
    expect(followRes.status).toBe(200);
    expect(followRes.data.following).toBe(true);

    const feedRes = await ctx.http.get('/v1/social/feed', {
      headers: { Authorization: `Bearer ${bob.accessToken}` },
    });
    expect(feedRes.status).toBe(200);
    expect(
      (feedRes.data.items as Array<{ id: string }>).some((p) => p.id === postId),
    ).toBe(true);

    // 3. Bob likes & bookmarks Alice's post
    const likeRes = await ctx.http.post(
      `/v1/social/posts/${postId}/like`,
      {},
      {
        headers: { Authorization: `Bearer ${bob.accessToken}` },
      },
    );
    expect(likeRes.status).toBe(200);
    expect(likeRes.data.isLiked).toBe(true);

    const bookmarkRes = await ctx.http.post(
      `/v1/social/posts/${postId}/bookmark`,
      {},
      {
        headers: { Authorization: `Bearer ${bob.accessToken}` },
      },
    );
    expect(bookmarkRes.status).toBe(200);
    expect(bookmarkRes.data.isBookmarked).toBe(true);

    // 4. Communications XMPP credentials, DM room & Group MUC room in ejabberd
    const credsRes = await ctx.http.get('/v1/comm/credentials', {
      headers: { Authorization: `Bearer ${alice.accessToken}` },
    });
    expect(credsRes.status).toBe(200);
    expect(credsRes.data.jid).toContain('@');

    const dmRes = await ctx.http.post(
      '/v1/comm/rooms/dm',
      {
        peerUserId: bob.user.id,
      },
      {
        headers: { Authorization: `Bearer ${alice.accessToken}` },
      },
    );
    expect(dmRes.status).toBe(200);
    expect(dmRes.data.type).toBe('dm');

    const groupRes = await ctx.http.post(
      '/v1/comm/rooms/group',
      {
        name: `Weekend Trip ${randomUUID().slice(0, 6)}`,
        memberUserIds: [bob.user.id],
      },
      {
        headers: { Authorization: `Bearer ${alice.accessToken}` },
      },
    );
    expect(groupRes.status).toBe(201);
    const groupRoomId: string = groupRes.data.id;

    // 5. Start, join, and end a LiveKit audio/video call in the group room
    const startCallRes = await ctx.http.post(
      '/v1/comm/calls',
      {
        roomId: groupRoomId,
        kind: 'audio',
      },
      {
        headers: { Authorization: `Bearer ${alice.accessToken}` },
      },
    );
    expect(startCallRes.status).toBe(201);
    expect(startCallRes.data.token).toBeTruthy();
    const callId: string = startCallRes.data.call.id;

    const joinCallRes = await ctx.http.post(
      `/v1/comm/calls/${callId}/join`,
      {},
      {
        headers: { Authorization: `Bearer ${bob.accessToken}` },
      },
    );
    expect(joinCallRes.status).toBe(200);
    expect(joinCallRes.data.token).toBeTruthy();

    const endCallRes = await ctx.http.post(
      `/v1/comm/calls/${callId}/end`,
      {},
      {
        headers: { Authorization: `Bearer ${alice.accessToken}` },
      },
    );
    expect(endCallRes.status).toBe(200);
    expect(endCallRes.data.status).toBe('ended');
  }, 35_000);
});
