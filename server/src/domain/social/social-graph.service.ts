import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { EventEnvelope } from '@project/shared-types';
import { TrendingTag } from '@project/domain-social';
import { EventBusService } from '../../core/event-bus.service';
import { GraphService } from '../../core/graph.service';

@Injectable()
export class SocialGraphService implements OnModuleInit {
  private readonly logger = new Logger(SocialGraphService.name);
  private readonly trendingCacheKey = 'social:trending:tags:v1';

  constructor(
    private readonly eventBus: EventBusService,
    private readonly graphService: GraphService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.eventBus.subscribe<{
      actorUserId: string;
      targetUserId: string;
      action: 'follow' | 'unfollow' | 'block' | 'unblock';
    }>({
      stream: 'SOCIAL',
      subject: 'social.follow.changed',
      consumerGroup: 'cg-social-graph-follows',
      handler: async (envelope) => {
        await this.projectRelationshipChange(envelope);
      },
    });

    await this.eventBus.subscribe<{
      postId: string;
      authorUserId: string;
      hashtags: string[];
    }>({
      stream: 'SOCIAL',
      subject: 'social.post.created',
      consumerGroup: 'cg-social-graph-posts',
      handler: async (envelope) => {
        await this.projectPostCreated(envelope);
      },
    });
  }

  private async projectRelationshipChange(
    envelope: EventEnvelope<{
      actorUserId: string;
      targetUserId: string;
      action: 'follow' | 'unfollow' | 'block' | 'unblock';
    }>,
  ): Promise<void> {
    const { actorUserId, targetUserId, action } = envelope.payload;

    if (action === 'follow') {
      await this.graphService.query(
        `
        MERGE (a:User {id: $actorUserId})
        MERGE (b:User {id: $targetUserId})
        MERGE (a)-[:FOLLOWS]->(b)
        `,
        { actorUserId, targetUserId },
      );
    } else if (action === 'unfollow') {
      await this.graphService.query(
        `
        MATCH (a:User {id: $actorUserId})-[r:FOLLOWS]->(b:User {id: $targetUserId})
        DELETE r
        `,
        { actorUserId, targetUserId },
      );
    } else if (action === 'block') {
      await this.graphService.query(
        `
        MERGE (a:User {id: $actorUserId})
        MERGE (b:User {id: $targetUserId})
        MERGE (a)-[:BLOCKED]->(b)
        WITH a, b
        OPTIONAL MATCH (a)-[r1:FOLLOWS]->(b)
        DELETE r1
        WITH a, b
        OPTIONAL MATCH (b)-[r2:FOLLOWS]->(a)
        DELETE r2
        `,
        { actorUserId, targetUserId },
      );
    } else if (action === 'unblock') {
      await this.graphService.query(
        `
        MATCH (a:User {id: $actorUserId})-[r:BLOCKED]->(b:User {id: $targetUserId})
        DELETE r
        `,
        { actorUserId, targetUserId },
      );
    }
  }

  private async projectPostCreated(
    envelope: EventEnvelope<{
      postId: string;
      authorUserId: string;
      hashtags: string[];
    }>,
  ): Promise<void> {
    const { postId, authorUserId, hashtags } = envelope.payload;

    await this.graphService.query(
      `
      MERGE (u:User {id: $authorUserId})
      MERGE (p:Post {id: $postId})
      MERGE (u)-[:POSTED]->(p)
      `,
      { authorUserId, postId },
    );

    if (!hashtags || hashtags.length === 0) return;

    const counts =
      (await this.cacheManager.get<Record<string, number>>(
        this.trendingCacheKey,
      )) ?? {};

    for (const rawTag of hashtags) {
      const tag = rawTag.toLowerCase().replace(/^#/, '');
      if (!tag) continue;

      await this.graphService.query(
        `
        MATCH (p:Post {id: $postId})
        MERGE (h:Hashtag {name: $tag})
        MERGE (p)-[:TAGGED]->(h)
        `,
        { postId, tag },
      );

      counts[tag] = (counts[tag] ?? 0) + 1;
    }

    await this.cacheManager.set(this.trendingCacheKey, counts, 24 * 60 * 60 * 1000);
  }

  /**
   * 2-hop FalkorDB friend-of-friend recommendation query excluding already-followed/blocked users.
   */
  async getSuggestedUserIds(
    userId: string,
    limit = 15,
  ): Promise<string[]> {
    try {
      const res = await this.graphService.readQuery<{ candidateId: string }>(
        `
        MATCH (me:User {id: $userId})-[:FOLLOWS]->(:User)-[:FOLLOWS]->(candidate:User)
        WHERE candidate.id <> $userId
          AND NOT (me)-[:FOLLOWS]->(candidate)
          AND NOT (me)-[:BLOCKED]->(candidate)
          AND NOT (candidate)-[:BLOCKED]->(me)
        RETURN candidate.id AS candidateId, count(*) AS mutuals
        ORDER BY mutuals DESC
        LIMIT $limit
        `,
        { userId, limit },
      );

      return (res ?? [])
        .map((row) => row.candidateId)
        .filter((id): id is string => Boolean(id));
    } catch (err) {
      this.logger.warn(
        `FalkorDB user suggestion query failed: ${
          err instanceof Error ? err.message : err
        }`,
      );
      return [];
    }
  }

  async getTrendingTags(limit = 10): Promise<TrendingTag[]> {
    const counts =
      (await this.cacheManager.get<Record<string, number>>(
        this.trendingCacheKey,
      )) ?? {};

    return Object.entries(counts)
      .map(([tag, postCount]) => ({ tag, postCount }))
      .sort((a, b) => b.postCount - a.postCount)
      .slice(0, limit);
  }
}
