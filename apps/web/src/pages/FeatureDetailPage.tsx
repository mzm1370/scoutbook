import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  CardContent,
} from '@scoutbook/ui/components/card';
import {
  canRaciLetter,
  type Feature,
  type FeatureStage,
  type RaciAssignment,
} from '@scoutbook/types';
import { useAbility } from '@web/auth/AbilityContext';
import { useAuth } from '@web/auth/AuthContext';
import { FeatureImplementationLogPanel } from '@web/components/feature-implementation-log-panel';
import { FeatureBugTriagePanel } from '@web/components/feature-bug-triage-panel';
import { FeatureDetailSection } from '@web/components/feature-detail-section';
import { FeatureProcessTrackPanel } from '@web/components/feature-process-track-panel';
import { FeatureRfcCheckPanel } from '@web/components/feature-rfc-check-panel';
import { FeatureRfcDocumentPanel } from '@web/components/feature-rfc-document-panel';
import { FeatureUxDesignPanel } from '@web/components/feature-ux-design-panel';
import { FeatureTestPlanPanel } from '@web/components/feature-test-plan-panel';
import { FeatureRaciPanel } from '@web/components/feature-raci-panel';
import { FeatureReleaseLogPanel } from '@web/components/feature-release-log-panel';
import { FeatureTestHealthPanel } from '@web/components/feature-test-health-panel';
import { FeatureReviewChecklistPanel } from '@web/components/feature-review-checklist-panel';
import { FeatureScoutingPanel } from '@web/components/feature-scouting-panel';
import { FeatureStageHistoryPanel } from '@web/components/feature-stage-history-panel';
import { FeatureStagePanel } from '@web/components/feature-stage-panel';
import { FeatureTestingChecklistPanel } from '@web/components/feature-testing-checklist-panel';
import { PageHeader } from '@web/components/page-header';
import { RepoScoutDraftsBanner } from '@web/components/repo-scout-drafts-banner';
import { RiskBadge, StageBadge, TrackBadge } from '@web/components/feature-badges';
import { featuresApi } from '@web/lib/api';
import { startEffectAsync } from '@web/lib/effect-async';
import { useProject } from '@web/projects/ProjectContext';

type SectionId =
  | 'overview'
  | 'discovery'
  | 'decide'
  | 'assign'
  | 'build'
  | 'ship';

const SECTION_META: Array<{
  id: SectionId;
  label: string;
  title: string;
  description: string;
  stages: FeatureStage[];
}> = [
  {
    id: 'overview',
    label: 'Overview',
    title: 'Overview',
    description: 'Problem, track, and where this feature sits in the lifecycle.',
    stages: [],
  },
  {
    id: 'discovery',
    label: 'Discovery',
    title: 'Discovery',
    description: 'Short scouting notes — unknowns, decisions, and blockers.',
    stages: ['IDEA', 'SCOUTING'],
  },
  {
    id: 'decide',
    label: 'Decide',
    title: 'Decide',
    description: 'RFC check, design doc, and UX states before ownership.',
    stages: ['RFC'],
  },
  {
    id: 'assign',
    label: 'Assign',
    title: 'Assign',
    description: 'RACI roles and the test plan gate into implementation.',
    stages: ['RACI'],
  },
  {
    id: 'build',
    label: 'Build',
    title: 'Build & verify',
    description: 'Implementation log, testing, and review checklists.',
    stages: ['IMPLEMENTATION', 'TESTING', 'REVIEW'],
  },
  {
    id: 'ship',
    label: 'Ship',
    title: 'Ship & watch',
    description: 'Release notes, bug triage, and post-release test health.',
    stages: ['RELEASE'],
  },
];

function sectionForStage(stage: FeatureStage): SectionId {
  const match = SECTION_META.find((s) => s.stages.includes(stage));
  return match?.id ?? 'overview';
}

function defaultOpenMap(stage: FeatureStage): Record<SectionId, boolean> {
  const current = sectionForStage(stage);
  return {
    overview: true,
    discovery: current === 'discovery',
    decide: current === 'decide',
    assign: current === 'assign',
    build: current === 'build',
    ship: current === 'ship',
  };
}

export function FeatureDetailPage() {
  const { id } = useParams();
  const { token, user } = useAuth();
  const ability = useAbility();
  const { setActiveProjectId } = useProject();
  const [feature, setFeature] = useState<Feature | null>(null);
  const [raciRows, setRaciRows] = useState<RaciAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [openSections, setOpenSections] = useState<Record<SectionId, boolean>>(
    () => defaultOpenMap('IDEA'),
  );

  const canAdvance = ability.can('advance', 'Feature');
  const canUpdateFeature = ability.can('update', 'Feature');
  const role = user?.role;
  const canAcceptRfc =
    ability.can('accept', 'RfcCheck') &&
    (role ? canRaciLetter(role, raciRows, 'acceptRfc') : false);
  const canDecideRfcDoc =
    ability.can('accept', 'RfcDocument') &&
    (role ? canRaciLetter(role, raciRows, 'acceptRfc') : false);
  const canUpdateScouting = role
    ? canRaciLetter(role, raciRows, 'updateScouting')
    : false;
  const canUpdateImplLog = role
    ? canRaciLetter(role, raciRows, 'updateImplementationLog')
    : false;
  const canUpdateTesting = role
    ? canRaciLetter(role, raciRows, 'updateTestingChecklist')
    : false;
  const canUpdateReview = role
    ? canRaciLetter(role, raciRows, 'updateReviewChecklist')
    : false;
  const canUpdateRelease = role
    ? canRaciLetter(role, raciRows, 'updateReleaseLog')
    : false;
  const featureId = id != null ? Number(id) : Number.NaN;
  const idOk = Number.isFinite(featureId);
  const canFetch = Boolean(token && idOk);

  useEffect(() => {
    if (!canFetch || !token) {
      return;
    }
    return startEffectAsync(async (ctl) => {
      setLoading(true);
      try {
        const row = await featuresApi.get(token, featureId);
        if (!ctl.cancelled) {
          setFeature(row);
          setOpenSections(defaultOpenMap(row.currentStage));
          // Pin header project to this Feature’s owner; switcher is locked here.
          setActiveProjectId(row.projectId);
        }
      } catch {
        if (!ctl.cancelled) setFeature(null);
      } finally {
        if (!ctl.cancelled) setLoading(false);
      }
    });
  }, [canFetch, token, featureId, setActiveProjectId]);

  const currentSection = useMemo(
    () => (feature ? sectionForStage(feature.currentStage) : 'overview'),
    [feature],
  );

  function setSectionOpen(sectionId: SectionId, open: boolean) {
    setOpenSections((prev) => ({ ...prev, [sectionId]: open }));
  }

  function jumpTo(sectionId: SectionId) {
    setSectionOpen(sectionId, true);
    requestAnimationFrame(() => {
      document
        .getElementById(sectionId)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const showLoading = canFetch && loading;
  const notFound = !canFetch || (!loading && !feature);

  return (
    <>
      <PageHeader
        title={feature?.title ?? (showLoading ? 'Loading…' : 'Feature')}
        description={
          feature
            ? 'Work the current step, then jump to the next category when ready.'
            : undefined
        }
        actions={
          <Link
            to="/features"
            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            ← All features
          </Link>
        }
      />

      {showLoading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : null}

      {!showLoading && notFound ? (
        <p className="text-sm text-muted-foreground">Feature not found.</p>
      ) : null}

      {feature && token ? (
        <div className="grid gap-4">
          <nav
            aria-label="Feature sections"
            className="sticky top-14 z-10 -mx-1 flex gap-2 overflow-x-auto border-b border-border/60 bg-background/95 px-1 py-2 backdrop-blur supports-backdrop-filter:bg-background/80"
          >
            {SECTION_META.map((section) => {
              const isCurrent = section.id === currentSection;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => jumpTo(section.id)}
                  className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-3 text-sm whitespace-nowrap outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9 ${
                    isCurrent
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  }`}
                  aria-current={isCurrent ? 'true' : undefined}
                >
                  {section.label}
                </button>
              );
            })}
          </nav>

          <RepoScoutDraftsBanner featureId={feature.id} />

          <FeatureDetailSection
            id="overview"
            title="Overview"
            description="Problem, track, and where this feature sits in the lifecycle."
            current={currentSection === 'overview'}
            open={openSections.overview}
            onOpenChange={(open) => setSectionOpen('overview', open)}
          >
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <StageBadge stage={feature.currentStage} />
                  <RiskBadge tier={feature.riskTier} />
                  <TrackBadge track={feature.processTrack} />
                </div>
                <CardTitle className="text-xl">{feature.title}</CardTitle>
                <CardDescription>Problem statement</CardDescription>
              </CardHeader>
              <CardContent className="whitespace-pre-wrap text-sm leading-relaxed">
                {feature.problem}
              </CardContent>
            </Card>

            <FeatureProcessTrackPanel
              feature={feature}
              token={token}
              canUpdate={canUpdateFeature}
              onUpdated={setFeature}
            />

            <FeatureStagePanel
              feature={feature}
              token={token}
              canAdvance={canAdvance}
              onAdvanced={(updated) => {
                setFeature(updated);
                setOpenSections(defaultOpenMap(updated.currentStage));
              }}
            />

            <FeatureStageHistoryPanel
              featureId={feature.id}
              token={token}
              refreshKey={`${feature.currentStage}:${feature.updatedAt}`}
            />
          </FeatureDetailSection>

          <FeatureDetailSection
            id="discovery"
            title="Discovery"
            description="Short scouting notes — unknowns, decisions, and blockers."
            current={currentSection === 'discovery'}
            open={openSections.discovery}
            onOpenChange={(open) => setSectionOpen('discovery', open)}
          >
            <FeatureScoutingPanel
              featureId={feature.id}
              token={token}
              canWrite={canUpdateScouting}
            />
          </FeatureDetailSection>

          <FeatureDetailSection
            id="decide"
            title="Decide"
            description="RFC check, design doc, and UX states before ownership."
            current={currentSection === 'decide'}
            open={openSections.decide}
            onOpenChange={(open) => setSectionOpen('decide', open)}
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <FeatureRfcCheckPanel
                featureId={feature.id}
                token={token}
                canAccept={canAcceptRfc}
                processTrack={feature.processTrack}
              />
              <FeatureRfcDocumentPanel
                featureId={feature.id}
                token={token}
                canDecide={canDecideRfcDoc}
                processTrack={feature.processTrack}
              />
            </div>
            <FeatureUxDesignPanel
              featureId={feature.id}
              token={token}
              processTrack={feature.processTrack}
            />
          </FeatureDetailSection>

          <FeatureDetailSection
            id="assign"
            title="Assign"
            description="RACI roles and the test plan gate into implementation."
            current={currentSection === 'assign'}
            open={openSections.assign}
            onOpenChange={(open) => setSectionOpen('assign', open)}
          >
            <FeatureRaciPanel
              featureId={feature.id}
              token={token}
              onRowsChange={setRaciRows}
            />
            <FeatureTestPlanPanel
              featureId={feature.id}
              token={token}
              processTrack={feature.processTrack}
            />
          </FeatureDetailSection>

          <FeatureDetailSection
            id="build"
            title="Build & verify"
            description="Implementation log, testing, and review checklists."
            current={currentSection === 'build'}
            open={openSections.build}
            onOpenChange={(open) => setSectionOpen('build', open)}
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <FeatureImplementationLogPanel
                featureId={feature.id}
                token={token}
                canWrite={canUpdateImplLog}
              />
              <FeatureTestingChecklistPanel
                featureId={feature.id}
                token={token}
                canWrite={canUpdateTesting}
              />
            </div>
            <FeatureReviewChecklistPanel
              featureId={feature.id}
              token={token}
              canWrite={canUpdateReview}
            />
          </FeatureDetailSection>

          <FeatureDetailSection
            id="ship"
            title="Ship & watch"
            description="Release notes, bug triage, and post-release test health."
            current={currentSection === 'ship'}
            open={openSections.ship}
            onOpenChange={(open) => setSectionOpen('ship', open)}
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <FeatureReleaseLogPanel
                featureId={feature.id}
                token={token}
                canWrite={canUpdateRelease}
              />
              <FeatureBugTriagePanel featureId={feature.id} token={token} />
            </div>
            <FeatureTestHealthPanel featureId={feature.id} token={token} />
          </FeatureDetailSection>
        </div>
      ) : null}
    </>
  );
}
