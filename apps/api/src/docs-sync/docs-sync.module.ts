import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessModule } from '@api/access/access.module.js';
import { AuthModule } from '@api/auth/auth.module.js';
import { DocsSyncController } from '@api/docs-sync/docs-sync.controller.js';
import { DocsSyncService } from '@api/docs-sync/docs-sync.service.js';
import { Project } from '@api/docs-sync/entities/project.entity.js';
import { ProjectsController } from '@api/docs-sync/projects.controller.js';
import { FetchGithubApiClient } from '@api/docs-sync/github/fetch-github-api.client.js';
import { GITHUB_API_CLIENT } from '@api/docs-sync/github/github-api.client.js';
import { Feature } from '@api/features/entities/feature.entity.js';
import { FeatureRelation } from '@api/features/entities/feature-relation.entity.js';
import { FeatureRfcCheck } from '@api/features/entities/feature-rfc-check.entity.js';
import { FeatureRfcDocument } from '@api/features/entities/feature-rfc-document.entity.js';
import { RaciAssignment } from '@api/features/entities/raci-assignment.entity.js';
import { ScoutingEntry } from '@api/features/entities/scouting-entry.entity.js';

@Module({
  imports: [
    AuthModule,
    forwardRef(() => AccessModule),
    TypeOrmModule.forFeature([
      Project,
      Feature,
      ScoutingEntry,
      FeatureRfcCheck,
      FeatureRfcDocument,
      RaciAssignment,
      FeatureRelation,
    ]),
  ],
  controllers: [ProjectsController, DocsSyncController],
  providers: [
    DocsSyncService,
    FetchGithubApiClient,
    { provide: GITHUB_API_CLIENT, useExisting: FetchGithubApiClient },
  ],
  exports: [DocsSyncService],
})
export class DocsSyncModule {}
