import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessModule } from '@api/access/access.module.js';
import { AuthModule } from '@api/auth/auth.module.js';
import { DocsSyncModule } from '@api/docs-sync/docs-sync.module.js';
import { Feature } from '@api/features/entities/feature.entity.js';
import { FeatureBugTriage } from '@api/features/entities/feature-bug-triage.entity.js';
import { FeatureImplementationLog } from '@api/features/entities/feature-implementation-log.entity.js';
import { FeatureReleaseLog } from '@api/features/entities/feature-release-log.entity.js';
import { FeatureRelation } from '@api/features/entities/feature-relation.entity.js';
import { FeatureReviewChecklist } from '@api/features/entities/feature-review-checklist.entity.js';
import { FeatureRfcCheck } from '@api/features/entities/feature-rfc-check.entity.js';
import { FeatureRfcDocument } from '@api/features/entities/feature-rfc-document.entity.js';
import { FeatureStageHistory } from '@api/features/entities/feature-stage-history.entity.js';
import { FeatureTestingChecklist } from '@api/features/entities/feature-testing-checklist.entity.js';
import { FeatureTestHealth } from '@api/features/entities/feature-test-health.entity.js';
import { FeatureTestPlan } from '@api/features/entities/feature-test-plan.entity.js';
import { FeatureUxDesign } from '@api/features/entities/feature-ux-design.entity.js';
import { RaciAssignment } from '@api/features/entities/raci-assignment.entity.js';
import { ScoutingEntry } from '@api/features/entities/scouting-entry.entity.js';
import { FeatureBugTriageController } from '@api/features/feature-bug-triage.controller.js';
import { FeatureBugTriageService } from '@api/features/feature-bug-triage.service.js';
import { AmbiguityTrackingController } from '@api/features/ambiguity-tracking.controller.js';
import { DecisionsNeededController } from '@api/features/decisions-needed.controller.js';
import { FeatureImplementationLogController } from '@api/features/feature-implementation-log.controller.js';
import { FeatureImplementationLogService } from '@api/features/feature-implementation-log.service.js';
import { FeatureRaciAclService } from '@api/features/feature-raci-acl.service.js';
import { FeatureRaciController } from '@api/features/feature-raci.controller.js';
import { FeatureRaciService } from '@api/features/feature-raci.service.js';
import { FeatureRelationController } from '@api/features/feature-relation.controller.js';
import { FeatureRelationService } from '@api/features/feature-relation.service.js';
import { FeatureReleaseLogController } from '@api/features/feature-release-log.controller.js';
import { FeatureReleaseLogService } from '@api/features/feature-release-log.service.js';
import { FeatureReviewChecklistController } from '@api/features/feature-review-checklist.controller.js';
import { FeatureReviewChecklistService } from '@api/features/feature-review-checklist.service.js';
import { FeatureRfcCheckController } from '@api/features/feature-rfc-check.controller.js';
import { FeatureRfcCheckService } from '@api/features/feature-rfc-check.service.js';
import { FeatureRfcDocumentController } from '@api/features/feature-rfc-document.controller.js';
import { FeatureRfcDocumentService } from '@api/features/feature-rfc-document.service.js';
import { FeatureTestingChecklistController } from '@api/features/feature-testing-checklist.controller.js';
import { FeatureTestingChecklistService } from '@api/features/feature-testing-checklist.service.js';
import { FeatureTestHealthController } from '@api/features/feature-test-health.controller.js';
import { FeatureTestHealthService } from '@api/features/feature-test-health.service.js';
import { FeatureTestPlanController } from '@api/features/feature-test-plan.controller.js';
import { FeatureTestPlanService } from '@api/features/feature-test-plan.service.js';
import { FeatureUxDesignController } from '@api/features/feature-ux-design.controller.js';
import { FeatureUxDesignService } from '@api/features/feature-ux-design.service.js';
import { FeaturesController } from '@api/features/features.controller.js';
import { FeaturesService } from '@api/features/features.service.js';
import { ScoutingController } from '@api/features/scouting.controller.js';
import { ScoutingService } from '@api/features/scouting.service.js';

@Module({
  imports: [
    AuthModule,
    AccessModule,
    DocsSyncModule,
    TypeOrmModule.forFeature([
      Feature,
      ScoutingEntry,
      FeatureRfcCheck,
      FeatureRfcDocument,
      FeatureUxDesign,
      FeatureTestPlan,
      FeatureTestHealth,
      RaciAssignment,
      FeatureImplementationLog,
      FeatureTestingChecklist,
      FeatureReviewChecklist,
      FeatureReleaseLog,
      FeatureBugTriage,
      FeatureStageHistory,
      FeatureRelation,
    ]),
  ],
  controllers: [
    FeaturesController,
    ScoutingController,
    DecisionsNeededController,
    AmbiguityTrackingController,
    FeatureRfcCheckController,
    FeatureRfcDocumentController,
    FeatureUxDesignController,
    FeatureTestPlanController,
    FeatureTestHealthController,
    FeatureRaciController,
    FeatureImplementationLogController,
    FeatureTestingChecklistController,
    FeatureReviewChecklistController,
    FeatureReleaseLogController,
    FeatureBugTriageController,
    FeatureRelationController,
  ],
  providers: [
    FeaturesService,
    ScoutingService,
    FeatureRfcCheckService,
    FeatureRfcDocumentService,
    FeatureUxDesignService,
    FeatureTestPlanService,
    FeatureTestHealthService,
    FeatureRaciService,
    FeatureRaciAclService,
    FeatureImplementationLogService,
    FeatureTestingChecklistService,
    FeatureReviewChecklistService,
    FeatureReleaseLogService,
    FeatureBugTriageService,
    FeatureRelationService,
  ],
  exports: [
    FeaturesService,
    ScoutingService,
    FeatureRfcCheckService,
    FeatureRfcDocumentService,
    FeatureUxDesignService,
    FeatureTestPlanService,
    FeatureTestHealthService,
    FeatureRaciService,
    FeatureRaciAclService,
    FeatureImplementationLogService,
    FeatureTestingChecklistService,
    FeatureReviewChecklistService,
    FeatureReleaseLogService,
    FeatureBugTriageService,
    FeatureRelationService,
  ],
})
export class FeaturesModule {}
