import {
  Inject,
  Injectable,
  NotFoundException,
  OnApplicationBootstrap,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import {
  UpsertSystemConfigDto,
  SystemConfigResponseDto,
  SystemConfig,
} from '@project/shared-types';
import { DefaultFinanceProcessorOptions } from '../common/general';

/**
 * Global Operations Configuration Service
 *
 * Manages runtime variables using a Cache-Aside strategy backed by
 * NestJS CacheModule (KeyvRedis -> Valkey).
 */
@Injectable()
export class SystemConfigService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SystemConfigService.name);
  private readonly cachePrefix = 'sys_config:';
  private readonly cacheTtlMs = 300_000; // 5 minutes in milliseconds (cache-manager v6 / Keyv)

  constructor(
    @InjectRepository(SystemConfig)
    private readonly configRepository: Repository<SystemConfig>,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
  ) {}

  /**
   * NestJS Lifecycle Hook: Runs automatically when application boots up.
   * Guarantees essential configurations exist in the primary database state.
   */
  async onApplicationBootstrap(): Promise<void> {
    this.logger.log('Verifying operational system configurations...');
    try {
      await this.ensureDefaultTextConfig(
        'FIREFLY_NAMESPACE',
        DefaultFinanceProcessorOptions.FIREFLY_NAMESPACE,
        'Active Hyperledger FireFly namespace',
      );
      await this.ensureDefaultTextConfig(
        'FIREFLY_TOKEN_POOL',
        DefaultFinanceProcessorOptions.FIREFLY_TOKEN_POOL,
        'Active FireFly ERC-20 stablecoin token pool',
      );
      await this.ensureDefaultTextConfig(
        'PRIMARY_CHAIN',
        DefaultFinanceProcessorOptions.PRIMARY_CHAIN,
        'Primary settlement blockchain identifier',
      );
    } catch (error) {
      this.logger.error('Failed to run system configuration startup seeds', error);
    }
  }

  /**
   * Internal Helper: Check and seed missing global configurations
   */
  private async ensureDefaultConfig(
    key: string,
    defaultNumericValue: string,
    description: string,
  ): Promise<void> {
    const exists = await this.configRepository.findOne({ where: { key } });
    if (!exists) {
      const seedConfig = this.configRepository.create({
        key,
        valueNumeric: defaultNumericValue,
        description,
        updatedBy: undefined, // System initialized
      });
      await this.configRepository.save(seedConfig);
      this.logger.log(
        `Successfully seeded system configuration default: [${key} = ${defaultNumericValue}]`,
      );
    }
  }

  /**
   * Internal Helper: Check and seed missing string/text global configurations
   */
  private async ensureDefaultTextConfig(
    key: string,
    defaultTextValue: string,
    description: string,
  ): Promise<void> {
    const exists = await this.configRepository.findOne({ where: { key } });
    if (!exists) {
      const seedConfig = this.configRepository.create({
        key,
        valueText: defaultTextValue,
        description,
        updatedBy: undefined,
      });
      await this.configRepository.save(seedConfig);
      this.logger.log(
        `Successfully seeded system text configuration default: [${key} = ${defaultTextValue}]`,
      );
    }
  }

  /**
   * Internal Helper: Retrieve a config value with Cache-Aside via CACHE_MANAGER
   */
  private async getCachedConfig(key: string): Promise<SystemConfig | null> {
    const cacheKey = `${this.cachePrefix}${key}`;

    // 1. Try to fetch from Valkey fast-path via CacheManager
    const cachedConfig = await this.cacheManager.get<SystemConfig>(cacheKey);
    if (cachedConfig) {
      return cachedConfig;
    }

    // 2. Cache miss -> read from primary database
    const config = await this.configRepository.findOne({ where: { key } });
    if (config) {
      // 3. Populate cache with a 5-minute TTL (in ms)
      await this.cacheManager.set(cacheKey, config, this.cacheTtlMs);
    }

    return config;
  }

  /**
   * Get a numeric configuration safely as a BigInt scaled to 6 decimals
   */
  async getNumericValue(key: string): Promise<bigint> {
    const config = await this.getCachedConfig(key);
    if (!config || !config.valueNumeric) {
      throw new NotFoundException(
        `Numeric configuration key '${key}' not found or unconfigured`,
      );
    }

    // Convert the decimal string straight into its 6-decimal BigInt raw scale.
    const [intPartRaw, decPartRaw = ''] = config.valueNumeric.split('.');
    const intPart = intPartRaw === '' ? '0' : intPartRaw;
    const decPart = decPartRaw.padEnd(6, '0').slice(0, 6);
    return BigInt(`${intPart}${decPart}`);
  }

  /**
   * Get a raw string/text configuration value
   */
  async getTextValue(key: string): Promise<string> {
    const config = await this.getCachedConfig(key);
    if (!config || !config.valueText) {
      throw new NotFoundException(
        `Text configuration key '${key}' not found or unconfigured`,
      );
    }
    return config.valueText;
  }

  /**
   * Administrative Route: Upsert configuration records and clear corresponding cache lines
   */
  async upsertConfig(
    dto: UpsertSystemConfigDto,
    actorId: string,
  ): Promise<SystemConfigResponseDto> {
    let config = await this.configRepository.findOne({ where: { key: dto.key } });

    if (!config) {
      config = this.configRepository.create({ key: dto.key });
    }

    config.valueText = dto.valueText;
    config.valueNumeric = dto.valueNumeric;
    config.description = dto.description;
    config.updatedBy = actorId;

    const savedConfig = await this.configRepository.save(config);

    // Cache Eviction Strategy: Purge cached values instantly via CacheManager
    const cacheKey = `${this.cachePrefix}${dto.key}`;
    await this.cacheManager.del(cacheKey);

    return {
      key: savedConfig.key,
      valueText: savedConfig.valueText,
      valueNumeric: savedConfig.valueNumeric,
      description: savedConfig.description,
      updatedBy: savedConfig.updatedBy,
      updatedAt: savedConfig.updatedAt,
    };
  }
}
