import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from '@api/app.controller.js';
import { AppService } from '@api/app.service.js';
import { AuthModule } from '@api/auth/auth.module.js';
import { AllExceptionsFilter } from '@api/common/filters/all-exceptions.filter.js';
import { ResponseTransformInterceptor } from '@api/common/interceptors/response-transform.interceptor.js';
import { RequestContextMiddleware } from '@api/common/middleware/request-context.middleware.js';
import { AccessModule } from '@api/access/access.module.js';
import { AiModule } from '@api/ai/ai.module.js';
import { FeaturesModule } from '@api/features/features.module.js';
import { DocsSyncModule } from '@api/docs-sync/docs-sync.module.js';
import { ProjectImportModule } from '@api/project-import/project-import.module.js';
import { TestInventoryModule } from '@api/test-inventory/test-inventory.module.js';
import { UsersModule } from '@api/users/users.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'mysql' as const,
        host: config.get<string>('DB_HOST'),
        port: Number(config.get('DB_PORT') ?? 3306),
        username: config.get<string>('DB_USER'),
        password: config.get<string>('DB_PASS'),
        database: config.get<string>('DB_NAME'),
        autoLoadEntities: true,
        synchronize: true,
      }),
    }),
    UsersModule,
    AuthModule,
    AccessModule,
    FeaturesModule,
    DocsSyncModule,
    AiModule,
    ProjectImportModule,
    TestInventoryModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_INTERCEPTOR, useClass: ResponseTransformInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestContextMiddleware).forRoutes('*');
  }
}
