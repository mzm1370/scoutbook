import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiController } from '@api/ai/ai.controller.js';
import { AiFeatureController } from '@api/ai/ai-feature.controller.js';
import { AiService } from '@api/ai/ai.service.js';
import { AiConnection } from '@api/ai/entities/ai-connection.entity.js';
import { AuthModule } from '@api/auth/auth.module.js';
import { DocsSyncModule } from '@api/docs-sync/docs-sync.module.js';
import { Feature } from '@api/features/entities/feature.entity.js';
import { FeaturesModule } from '@api/features/features.module.js';

@Module({
  imports: [
    AuthModule,
    FeaturesModule,
    DocsSyncModule,
    TypeOrmModule.forFeature([AiConnection, Feature]),
  ],
  controllers: [AiController, AiFeatureController],
  providers: [AiService],
  exports: [AiService],
})
export class AiModule {}
