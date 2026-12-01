import KeyvRedis from '@keyv/redis';
import { APP_GUARD } from '@nestjs/core';
import { Logger, Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CacheModule } from '@nestjs/cache-manager';
import { JwtModule } from '@nestjs/jwt';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule } from '@nestjs/config';
import { ConfigService } from '@nestjs/config';
import { getBullConfig } from '../common/bull.config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { DataSource } from 'typeorm';
import { environment } from '../common/environment';
import { CoreModule } from '../core/core.module';
import { StorageModule } from '../storage/storage.module';
import { CacheTTLDefaultOptions, DatabaseOptions, JWT_EXPIRY_OPTIONS, RateLimitDefaultOptions } from '../common/general';
import { RequestIdMiddleware } from '../bff';
import { DomainIdentityModule } from '../domain/identity/identity.module';
import { DomainFinanceModule } from '../domain/finance/finance.module';
import { DomainCommerceModule } from '../domain/commerce/commerce.module';
import { DomainSocialModule } from '../domain/social/social.module';
import { DomainCommunicationsModule } from '../domain/communications/communications.module';
import { DomainMiniappsModule } from '../domain/miniapps/miniapps.module';

@Module({
  imports: [
    ConfigModule.forRoot({isGlobal: true}),
    // Redis Cache Configurations
    CacheModule.registerAsync({
      isGlobal: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async () => {
        const redisUrl = environment.REDIS_URL; 
        return {
          stores: [
            new KeyvRedis(redisUrl),
          ],
          ttl: CacheTTLDefaultOptions.ONE_MINUTE,
        };
      },
    }),
    // NATS Client Configurations
    ClientsModule.registerAsync([
      {
        name: 'NATS_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: () => ({
          transport: Transport.NATS,
          options: {
            servers: [environment.NATS_URL],
          },
        }),
      },
    ]),
    // BullMQ Module & Configurations
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: getBullConfig,
    }),
    // Database Module & Configurations
    TypeOrmModule.forRoot({
      type: DatabaseOptions.DATABASE_TYPE,
      url: environment.DATABASE_URL,
      autoLoadEntities: true,
      installExtensions: true,
      synchronize: environment.ENVIRONMENT === "development" ? true : false, 
    }),
    // General Server Modules & Configurations
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.register({
      global: true,
      secret: environment.JWT_SECRET,
      signOptions: { expiresIn: JWT_EXPIRY_OPTIONS.FIFTEEN_MINUTES },
    }),
    ThrottlerModule.forRoot([{
      name: 'default',
      ttl: RateLimitDefaultOptions.ONE_MINUTE,
      limit: RateLimitDefaultOptions.LIMIT,
    }]),
    // Feature Modules & Configurations
    CoreModule,
    StorageModule,
    DomainIdentityModule,
    DomainFinanceModule,
    DomainCommerceModule,
    DomainSocialModule,
    DomainCommunicationsModule,
    DomainMiniappsModule,
  ],
  controllers: [AppController],
  providers: [
    // Providers
    AppService, 
    // Rate Limit
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    }
  ],
})
export class AppModule implements NestModule {
  constructor(private dataSource: DataSource) {
    Logger.log(`Successfully connected to ${dataSource.driver.database} current environment is ${environment.ENVIRONMENT}`);
  }
  // Apply Middlewares
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('{*path}');
  }
}