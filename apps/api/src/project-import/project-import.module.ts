import { Module } from '@nestjs/common';
import { AiModule } from '@api/ai/ai.module.js';
import { AuthModule } from '@api/auth/auth.module.js';
import { DocsSyncModule } from '@api/docs-sync/docs-sync.module.js';
import { FeaturesModule } from '@api/features/features.module.js';
import { GithubReadClient } from '@api/project-import/github-read.client.js';
import { ProjectImportController } from '@api/project-import/project-import.controller.js';
import { ProjectImportService } from '@api/project-import/project-import.service.js';

@Module({
  imports: [AuthModule, DocsSyncModule, FeaturesModule, AiModule],
  controllers: [ProjectImportController],
  providers: [ProjectImportService, GithubReadClient],
  exports: [ProjectImportService],
})
export class ProjectImportModule {}
