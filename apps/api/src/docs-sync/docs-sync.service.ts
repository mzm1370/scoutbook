import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import type {
  DocsSyncAuthMode,
  DocsSyncConnection,
  DocsSyncResult,
  Project as ProjectContract,
} from '@scoutbook/types';
import { UpsertDocsSyncConnectionDto } from '@api/docs-sync/dto/upsert-docs-sync-connection.dto.js';
import { CreateProjectDto } from '@api/docs-sync/dto/create-project.dto.js';
import { UpdateProjectDto } from '@api/docs-sync/dto/update-project.dto.js';
import { Project } from '@api/docs-sync/entities/project.entity.js';
import { fetchInstallationAccessToken } from '@api/docs-sync/github/github-app-auth.js';
import {
  GITHUB_API_CLIENT,
  normalizeGithubRepoUrl,
  parseGithubRepoUrl,
  type GithubApiClient,
} from '@api/docs-sync/github/github-api.client.js';
import {
  generateDocsMarkdown,
  type FeatureBundle,
  type RelationEdge,
} from '@api/docs-sync/markdown/generate-docs.js';
import {
  decryptToken,
  encryptToken,
  tokenLastFour,
} from '@api/docs-sync/token-crypto.js';
import { Feature } from '@api/features/entities/feature.entity.js';
import { FeatureRelation } from '@api/features/entities/feature-relation.entity.js';
import { FeatureRfcCheck } from '@api/features/entities/feature-rfc-check.entity.js';
import { FeatureRfcDocument } from '@api/features/entities/feature-rfc-document.entity.js';
import { RaciAssignment } from '@api/features/entities/raci-assignment.entity.js';
import { ScoutingEntry } from '@api/features/entities/scouting-entry.entity.js';

@Injectable()
export class DocsSyncService implements OnModuleInit {
  private readonly logger = new Logger(DocsSyncService.name);

  constructor(
    @InjectRepository(Project)
    private readonly projectsRepo: Repository<Project>,
    @InjectRepository(Feature)
    private readonly featuresRepo: Repository<Feature>,
    @InjectRepository(ScoutingEntry)
    private readonly scoutingRepo: Repository<ScoutingEntry>,
    @InjectRepository(FeatureRfcCheck)
    private readonly rfcCheckRepo: Repository<FeatureRfcCheck>,
    @InjectRepository(FeatureRfcDocument)
    private readonly rfcDocumentRepo: Repository<FeatureRfcDocument>,
    @InjectRepository(RaciAssignment)
    private readonly raciRepo: Repository<RaciAssignment>,
    @InjectRepository(FeatureRelation)
    private readonly relationsRepo: Repository<FeatureRelation>,
    @Inject(GITHUB_API_CLIENT)
    private readonly github: GithubApiClient,
    private readonly config: ConfigService,
    private readonly dataSource: DataSource,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.migrateLegacyConnection();
    await this.assignOrphanFeatures();
  }

  async listProjects(): Promise<ProjectContract[]> {
    const rows = await this.projectsRepo.find({ order: { id: 'ASC' } });
    return rows.map((row) => this.toProject(row));
  }

  async getProject(id: number): Promise<ProjectContract> {
    const row = await this.requireProject(id);
    return this.toProject(row);
  }

  async createProject(
    dto: CreateProjectDto,
    userId: number,
  ): Promise<ProjectContract> {
    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException('name is required');
    }
    let repoUrl: string;
    try {
      repoUrl = normalizeGithubRepoUrl(dto.repoUrl);
    } catch (error) {
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Invalid repoUrl',
      );
    }
    const key = this.requireEncryptionKey();
    const authMode: DocsSyncAuthMode = dto.authMode ?? 'PAT';
    const stub = this.projectsRepo.create({
      name,
      repoUrl,
      authMode,
      encryptedToken: '',
      encryptedPrivateKey: null,
      githubAppId: null,
      githubInstallationId: null,
      tokenLastFour: '',
      updatedByUserId: userId,
      lastSyncAt: null,
      lastPrUrl: null,
    });
    if (authMode === 'PAT') {
      return this.applyPatCredentials(stub, dto, userId, repoUrl, key, true);
    }
    return this.applyGithubAppCredentials(stub, dto, userId, repoUrl, key, true);
  }

  async updateProject(
    id: number,
    dto: UpdateProjectDto,
    userId: number,
  ): Promise<ProjectContract> {
    const existing = await this.requireProject(id);
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) throw new BadRequestException('name cannot be empty');
      existing.name = name;
    }
    let repoUrl = existing.repoUrl;
    if (dto.repoUrl !== undefined) {
      try {
        repoUrl = normalizeGithubRepoUrl(dto.repoUrl);
      } catch (error) {
        throw new BadRequestException(
          error instanceof Error ? error.message : 'Invalid repoUrl',
        );
      }
    }
    const key = this.requireEncryptionKey();
    const authMode: DocsSyncAuthMode =
      dto.authMode ?? existing.authMode ?? 'PAT';
    const credentialTouch =
      dto.token !== undefined ||
      dto.githubAppPrivateKey !== undefined ||
      dto.githubAppId !== undefined ||
      dto.githubInstallationId !== undefined ||
      dto.authMode !== undefined ||
      dto.repoUrl !== undefined;

    if (!credentialTouch && dto.name !== undefined) {
      existing.updatedByUserId = userId;
      const saved = await this.projectsRepo.save(existing);
      return this.toProject(saved);
    }

    if (authMode === 'PAT') {
      return this.applyPatCredentials(
        existing,
        dto,
        userId,
        repoUrl,
        key,
        false,
      );
    }
    return this.applyGithubAppCredentials(
      existing,
      dto,
      userId,
      repoUrl,
      key,
      false,
    );
  }

  async deleteProject(id: number): Promise<void> {
    const row = await this.requireProject(id);
    const featureCount = await this.featuresRepo.count({
      where: { projectId: id },
    });
    if (featureCount > 0) {
      throw new BadRequestException(
        `Cannot delete Project while ${featureCount} Feature(s) remain — move or delete them first`,
      );
    }
    await this.projectsRepo.remove(row);
  }

  async syncProject(id: number): Promise<DocsSyncResult> {
    const row = await this.requireProject(id);
    const key = this.requireEncryptionKey();
    let token: string;
    try {
      token = await this.resolveAccessToken(row, key);
    } catch (error) {
      throw new ServiceUnavailableException(
        error instanceof Error
          ? `GitHub auth failed: ${error.message}`
          : 'GitHub auth failed',
      );
    }
    const repo = parseGithubRepoUrl(row.repoUrl);
    const files = await this.buildMarkdownFiles(id);
    const branch = `scoutbook/docs-sync-${Math.floor(Date.now() / 1000)}`;

    let result: DocsSyncResult;
    try {
      result = await this.github.openDocsPr({
        token,
        repo,
        branch,
        files,
        commitMessage: 'chore: sync Scoutbook feature docs',
        prTitle: `Scoutbook docs sync (${row.name})`,
        prBody:
          'Automated PR from Scoutbook. Review generated Feature docs under `docs/features/`.',
      });
    } catch (error) {
      throw new ServiceUnavailableException(
        error instanceof Error
          ? `GitHub sync failed: ${error.message}`
          : 'GitHub sync failed',
      );
    }

    row.lastSyncAt = new Date();
    row.lastPrUrl = result.prUrl;
    await this.projectsRepo.save(row);
    return result;
  }

  async requireProjectEntity(id: number): Promise<Project> {
    return this.requireProject(id);
  }

  /** Legacy singleton status — first project or empty (RFC 0043 adapter). */
  async getConnection(): Promise<DocsSyncConnection> {
    const row = await this.findFirstProject();
    if (!row) {
      return {
        configured: false,
        repoUrl: null,
        authMode: 'PAT',
        hasToken: false,
        tokenLastFour: null,
        githubAppId: null,
        githubInstallationId: null,
        updatedAt: null,
        lastSyncAt: null,
        lastPrUrl: null,
      };
    }
    return this.toLegacyStatus(row);
  }

  /** Legacy upsert — updates first project or creates "Default". */
  async upsertConnection(
    dto: UpsertDocsSyncConnectionDto,
    userId: number,
  ): Promise<DocsSyncConnection> {
    const existing = await this.findFirstProject();
    if (existing) {
      const updated = await this.updateProject(
        existing.id,
        { ...dto, name: existing.name },
        userId,
      );
      return this.projectToLegacy(updated);
    }
    const created = await this.createProject(
      { ...dto, name: 'Default' },
      userId,
    );
    return this.projectToLegacy(created);
  }

  async deleteConnection(): Promise<void> {
    const row = await this.findFirstProject();
    if (!row) {
      throw new NotFoundException('No GitHub docs sync connection configured');
    }
    await this.deleteProject(row.id);
  }

  async sync(): Promise<DocsSyncResult> {
    const row = await this.findFirstProject();
    if (!row) {
      throw new NotFoundException('No GitHub docs sync connection configured');
    }
    return this.syncProject(row.id);
  }

  /**
   * Best-effort token for read APIs (RFC 0042).
   * Prefers `projectId` when set; else first configured project.
   */
  async tryResolveAccessToken(projectId?: number): Promise<string | null> {
    let row: Project | null = null;
    if (projectId != null) {
      row = await this.projectsRepo.findOneBy({ id: projectId });
    } else {
      row = await this.findFirstProject();
    }
    if (!row) return null;
    try {
      const key = this.requireEncryptionKey();
      return await this.resolveAccessToken(row, key);
    } catch {
      return null;
    }
  }

  private async migrateLegacyConnection(): Promise<void> {
    try {
      const hasLegacy = await this.dataSource.query(
        `SELECT COUNT(*) AS c FROM information_schema.tables
         WHERE table_schema = DATABASE() AND table_name = 'github_connection'`,
      );
      const count = Number(hasLegacy?.[0]?.c ?? 0);
      if (count === 0) return;

      const existingProjects = await this.projectsRepo.count();
      if (existingProjects > 0) return;

      const legacyRows: Array<Record<string, unknown>> =
        await this.dataSource.query(
          `SELECT * FROM github_connection ORDER BY id ASC`,
        );
      for (const legacy of legacyRows) {
        const created = this.projectsRepo.create({
          name: 'Default',
          repoUrl: String(legacy.repoUrl ?? ''),
          authMode: (legacy.authMode as DocsSyncAuthMode) ?? 'PAT',
          encryptedToken: String(legacy.encryptedToken ?? ''),
          encryptedPrivateKey:
            legacy.encryptedPrivateKey != null
              ? String(legacy.encryptedPrivateKey)
              : null,
          githubAppId:
            legacy.githubAppId != null ? String(legacy.githubAppId) : null,
          githubInstallationId:
            legacy.githubInstallationId != null
              ? String(legacy.githubInstallationId)
              : null,
          tokenLastFour: String(legacy.tokenLastFour ?? ''),
          updatedByUserId: Number(legacy.updatedByUserId ?? 0),
          lastSyncAt: legacy.lastSyncAt
            ? new Date(String(legacy.lastSyncAt))
            : null,
          lastPrUrl:
            legacy.lastPrUrl != null ? String(legacy.lastPrUrl) : null,
        });
        await this.projectsRepo.save(created);
      }
      this.logger.log(
        `Migrated ${legacyRows.length} github_connection row(s) to project`,
      );
    } catch (error) {
      this.logger.warn(
        `Legacy github_connection migrate skipped: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private async assignOrphanFeatures(): Promise<void> {
    const orphans = await this.featuresRepo.count({
      where: { projectId: IsNull() },
    });
    if (orphans === 0) return;

    let project = await this.findFirstProject();
    if (!project) {
      project = await this.projectsRepo.save(
        this.projectsRepo.create({
          name: 'Default',
          repoUrl: 'https://github.com/example/placeholder',
          authMode: 'PAT',
          encryptedToken: '',
          encryptedPrivateKey: null,
          githubAppId: null,
          githubInstallationId: null,
          tokenLastFour: '',
          updatedByUserId: 0,
          lastSyncAt: null,
          lastPrUrl: null,
        }),
      );
      this.logger.warn(
        'Created placeholder Default project for orphan Features — update credentials in Settings',
      );
    }
    await this.featuresRepo
      .createQueryBuilder()
      .update(Feature)
      .set({ projectId: project.id })
      .where('projectId IS NULL')
      .execute();
    this.logger.log(
      `Assigned ${orphans} Feature(s) to Project ${project.id} (${project.name})`,
    );
  }

  private async applyPatCredentials(
    row: Project,
    dto: {
      token?: string;
    },
    userId: number,
    repoUrl: string,
    key: string,
    isCreate: boolean,
  ): Promise<ProjectContract> {
    const token = dto.token?.trim();
    if (isCreate && !token) {
      throw new BadRequestException(
        'token is required when creating a PAT connection',
      );
    }

    row.repoUrl = repoUrl;
    row.authMode = 'PAT';
    row.updatedByUserId = userId;
    row.encryptedPrivateKey = null;
    row.githubAppId = null;
    row.githubInstallationId = null;
    if (token) {
      row.encryptedToken = encryptToken(token, key);
      row.tokenLastFour = tokenLastFour(token);
    } else if (!row.encryptedToken) {
      throw new BadRequestException(
        'token is required when switching to PAT without an existing PAT',
      );
    }
    const saved = await this.projectsRepo.save(row);
    return this.toProject(saved);
  }

  private async applyGithubAppCredentials(
    row: Project,
    dto: {
      githubAppId?: string;
      githubInstallationId?: string;
      githubAppPrivateKey?: string;
    },
    userId: number,
    repoUrl: string,
    key: string,
    isCreate: boolean,
  ): Promise<ProjectContract> {
    const appId = dto.githubAppId?.trim();
    const installationId = dto.githubInstallationId?.trim();
    const privateKey = dto.githubAppPrivateKey?.trim();

    if (isCreate) {
      if (!appId || !installationId || !privateKey) {
        throw new BadRequestException(
          'githubAppId, githubInstallationId, and githubAppPrivateKey are required when creating a GitHub App connection',
        );
      }
      row.repoUrl = repoUrl;
      row.authMode = 'GITHUB_APP';
      row.encryptedToken = '';
      row.encryptedPrivateKey = encryptToken(privateKey, key);
      row.githubAppId = appId;
      row.githubInstallationId = installationId;
      row.tokenLastFour = tokenLastFour(installationId);
      row.updatedByUserId = userId;
      const saved = await this.projectsRepo.save(row);
      return this.toProject(saved);
    }

    row.repoUrl = repoUrl;
    row.authMode = 'GITHUB_APP';
    row.updatedByUserId = userId;
    row.encryptedToken = '';
    if (appId) row.githubAppId = appId;
    if (installationId) {
      row.githubInstallationId = installationId;
      row.tokenLastFour = tokenLastFour(installationId);
    }
    if (privateKey) {
      row.encryptedPrivateKey = encryptToken(privateKey, key);
    }
    if (
      !row.githubAppId ||
      !row.githubInstallationId ||
      !row.encryptedPrivateKey
    ) {
      throw new BadRequestException(
        'GitHub App connection requires app id, installation id, and private key',
      );
    }
    const saved = await this.projectsRepo.save(row);
    return this.toProject(saved);
  }

  private async resolveAccessToken(
    row: Project,
    key: string,
  ): Promise<string> {
    if (row.authMode === 'GITHUB_APP') {
      if (
        !row.encryptedPrivateKey ||
        !row.githubAppId ||
        !row.githubInstallationId
      ) {
        throw new Error('GitHub App credentials are incomplete');
      }
      const privateKeyPem = decryptToken(row.encryptedPrivateKey, key);
      return fetchInstallationAccessToken({
        appId: row.githubAppId,
        installationId: row.githubInstallationId,
        privateKeyPem,
      });
    }
    if (!row.encryptedToken) {
      throw new Error('PAT is not configured');
    }
    return decryptToken(row.encryptedToken, key);
  }

  private async buildMarkdownFiles(projectId: number) {
    const features = await this.featuresRepo.find({
      where: { projectId },
      order: { id: 'ASC' },
    });
    const featureIds = features.map((f) => f.id);
    const [scouting, rfcChecks, rfcDocs, raci, relations] = await Promise.all([
      featureIds.length
        ? this.scoutingRepo.find({ where: { featureId: In(featureIds) } })
        : Promise.resolve([]),
      featureIds.length
        ? this.rfcCheckRepo.find({ where: { featureId: In(featureIds) } })
        : Promise.resolve([]),
      featureIds.length
        ? this.rfcDocumentRepo.find({ where: { featureId: In(featureIds) } })
        : Promise.resolve([]),
      featureIds.length
        ? this.raciRepo.find({
            where: { featureId: In(featureIds) },
            order: { sortOrder: 'ASC', id: 'ASC' },
          })
        : Promise.resolve([]),
      featureIds.length
        ? this.relationsRepo.find({
            where: [
              { fromFeatureId: In(featureIds) },
              { toFeatureId: In(featureIds) },
            ],
            order: { id: 'ASC' },
          })
        : Promise.resolve([]),
    ]);

    const idSet = new Set(featureIds);
    const scopedRelations = relations.filter(
      (rel) => idSet.has(rel.fromFeatureId) && idSet.has(rel.toFeatureId),
    );

    const byFeature = <T extends { featureId: number }>(rows: T[]) => {
      const map = new Map<number, T[]>();
      for (const row of rows) {
        const list = map.get(row.featureId) ?? [];
        list.push(row);
        map.set(row.featureId, list);
      }
      return map;
    };

    const scoutingMap = byFeature(scouting);
    const raciMap = byFeature(raci);
    const rfcMap = new Map(rfcChecks.map((r) => [r.featureId, r]));
    const rfcDocMap = new Map(rfcDocs.map((r) => [r.featureId, r]));
    const titleById = new Map(features.map((f) => [f.id, f.title]));

    const bundles: FeatureBundle[] = features.map((feature) => {
      const check = rfcMap.get(feature.id) ?? null;
      const doc = rfcDocMap.get(feature.id) ?? null;
      return {
        feature: {
          id: feature.id,
          title: feature.title,
          problem: feature.problem,
          currentStage: feature.currentStage,
          riskTier: feature.riskTier,
          processTrack: feature.processTrack,
        },
        scouting: (scoutingMap.get(feature.id) ?? []).map((row) => ({
          question: row.question,
          currentState: row.currentState,
          expected: row.expected,
          decision: row.decision,
          status: row.status,
        })),
        rfcCheck: check
          ? {
              status: check.status,
              summary: check.summary,
              changesSharedApi: check.changesSharedApi,
              newArchitecture: check.newArchitecture,
              multiAppImpact: check.multiAppImpact,
              docPath: check.docPath,
            }
          : null,
        rfcDocument: doc
          ? {
              status: doc.status,
              summary: doc.summary,
              motivation: doc.motivation,
              detailedDesign: doc.detailedDesign,
              alternatives: doc.alternatives,
              drawbacks: doc.drawbacks,
            }
          : null,
        raci: (raciMap.get(feature.id) ?? []).map((row) => ({
          stepName: row.stepName,
          poValue: row.poValue,
          pmValue: row.pmValue,
          developerValue: row.developerValue,
          qaValue: row.qaValue,
          designerValue: row.designerValue,
          techLeadValue: row.techLeadValue,
        })),
      };
    });

    const edges: RelationEdge[] = scopedRelations.map((rel) => ({
      fromId: rel.fromFeatureId,
      toId: rel.toFeatureId,
      fromTitle: titleById.get(rel.fromFeatureId) ?? `#${rel.fromFeatureId}`,
      toTitle: titleById.get(rel.toFeatureId) ?? `#${rel.toFeatureId}`,
    }));

    return generateDocsMarkdown(bundles, edges);
  }

  private async requireProject(id: number): Promise<Project> {
    const row = await this.projectsRepo.findOneBy({ id });
    if (!row) {
      throw new NotFoundException(`Project ${id} not found`);
    }
    return row;
  }

  private async findFirstProject(): Promise<Project | null> {
    const rows = await this.projectsRepo.find({
      order: { id: 'ASC' },
      take: 1,
    });
    return rows[0] ?? null;
  }

  private requireEncryptionKey(): string {
    const key = this.config.get<string>('DOCS_SYNC_ENCRYPTION_KEY');
    if (!key) {
      throw new BadRequestException(
        'DOCS_SYNC_ENCRYPTION_KEY is not configured on the API',
      );
    }
    return key;
  }

  private toProject(row: Project): ProjectContract {
    const hasToken =
      row.authMode === 'GITHUB_APP'
        ? Boolean(row.encryptedPrivateKey)
        : Boolean(row.encryptedToken);
    return {
      id: row.id,
      name: row.name,
      repoUrl: row.repoUrl,
      authMode: row.authMode ?? 'PAT',
      hasToken,
      tokenLastFour: row.tokenLastFour || null,
      githubAppId: row.githubAppId,
      githubInstallationId: row.githubInstallationId,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      lastSyncAt: row.lastSyncAt ? row.lastSyncAt.toISOString() : null,
      lastPrUrl: row.lastPrUrl,
    };
  }

  private toLegacyStatus(row: Project): DocsSyncConnection {
    const p = this.toProject(row);
    return {
      configured: true,
      repoUrl: p.repoUrl,
      authMode: p.authMode,
      hasToken: p.hasToken,
      tokenLastFour: p.tokenLastFour,
      githubAppId: p.githubAppId,
      githubInstallationId: p.githubInstallationId,
      updatedAt: p.updatedAt,
      lastSyncAt: p.lastSyncAt,
      lastPrUrl: p.lastPrUrl,
    };
  }

  private projectToLegacy(p: ProjectContract): DocsSyncConnection {
    return {
      configured: true,
      repoUrl: p.repoUrl,
      authMode: p.authMode,
      hasToken: p.hasToken,
      tokenLastFour: p.tokenLastFour,
      githubAppId: p.githubAppId,
      githubInstallationId: p.githubInstallationId,
      updatedAt: p.updatedAt,
      lastSyncAt: p.lastSyncAt,
      lastPrUrl: p.lastPrUrl,
    };
  }
}
