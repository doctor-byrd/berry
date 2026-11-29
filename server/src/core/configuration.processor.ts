import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { Job } from 'bullmq';
import { CoreJobActions } from '@project/shared-types';

@Processor(CoreJobActions.SET_CONFIGURATION)
export class ConfigurationProcessor extends WorkerHost {
  private readonly logger = new Logger(ConfigurationProcessor.name);
  private readonly cachePrefix = 'sys_config:';

  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {
    super();
  }

  /**
   * Evicts cached system configuration entries across pods when triggered
   * by external workers or administrative background jobs.
   */
  async process(job: Job<{ key: string }>): Promise<void> {
    const { key } = job.data;

    if (!key) {
      this.logger.warn(`Skipping cache eviction job [${job.id}] with missing key`);
      return;
    }

    const cacheKey = `${this.cachePrefix}${key}`;
    this.logger.log(`Processing cache eviction for system config key: [${cacheKey}]`);

    try {
      await this.cacheManager.del(cacheKey);
      this.logger.log(`Cache eviction completed for: [${cacheKey}]`);
    } catch (error) {
      this.logger.error(
        `Failed to evict system config cache for key [${cacheKey}]`,
        error instanceof Error ? error.stack : error,
      );
      throw error;
    }
  }
}
