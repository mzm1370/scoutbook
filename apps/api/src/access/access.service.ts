import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import {
  ACCESS_MATRIX_ROLES,
  FEATURE_ABILITY_KEYS,
  NAV_MENU_KEYS,
  abilitiesForRole,
  defaultAccessAbilityMatrix,
  defaultAccessMenuMatrix,
  menusForRole,
  type AccessAbilityCatalogItem,
  type AccessAbilityMatrix,
  type AccessMatrixResponse,
  type AccessMenuCatalogItem,
  type AccessMenuMatrix,
  type AccessMenusResponse,
  type AccessProjectCatalogItem,
  type AccessProjectMatrix,
  type AccessProjectMatrixResponse,
  type AccessProjectUser,
  type AuthUser,
  type FeatureAbilityKey,
  type NavMenuKey,
  type Project,
  type UserRole,
} from '@scoutbook/types';
import { AccessPolicy } from '@api/access/entities/access-policy.entity.js';
import { UserProjectAccess } from '@api/access/entities/user-project-access.entity.js';
import { Project as ProjectEntity } from '@api/docs-sync/entities/project.entity.js';
import { User } from '@api/users/entities/user.entity.js';

const POLICY_ID = 1;

const MENU_CATALOG: AccessMenuCatalogItem[] = [
  { key: 'home', label: 'Home' },
  { key: 'board', label: 'Board' },
  { key: 'features', label: 'All features' },
  { key: 'features.new', label: 'New feature' },
  { key: 'import', label: 'Repo Scout' },
  { key: 'lifecycle', label: 'Lifecycle' },
  { key: 'graph', label: 'Dependency graph' },
  { key: 'decisions', label: 'Decisions needed' },
  { key: 'ambiguity', label: 'Ambiguity tracking' },
  { key: 'inventory', label: 'Test inventory' },
];

const ABILITY_CATALOG: AccessAbilityCatalogItem[] = [
  { key: 'create.Feature', label: 'Create Feature' },
  { key: 'advance.Feature', label: 'Advance Feature stage' },
  { key: 'update.Feature', label: 'Update Feature (track/risk)' },
  { key: 'manage.Raci', label: 'Manage RACI' },
  { key: 'accept.Rfc', label: 'Accept RFC' },
  { key: 'manage.FeatureRelation', label: 'Manage dependency graph' },
  { key: 'manage.TestInventory', label: 'Manage test inventory' },
  { key: 'update.StageArtifacts', label: 'Update stage artifacts' },
];

@Injectable()
export class AccessService implements OnModuleInit {
  private cachedMenus = defaultAccessMenuMatrix();
  private cachedAbilities = defaultAccessAbilityMatrix();

  constructor(
    @InjectRepository(AccessPolicy)
    private readonly policyRepo: Repository<AccessPolicy>,
    @InjectRepository(UserProjectAccess)
    private readonly projectAccessRepo: Repository<UserProjectAccess>,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    @InjectRepository(ProjectEntity)
    private readonly projectsRepo: Repository<ProjectEntity>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.reloadCache();
  }

  /** Sync snapshot for CASL factory (after OnModuleInit). */
  getAbilityMatrixCached(): AccessAbilityMatrix {
    return this.cachedAbilities;
  }

  async menusForUser(role: UserRole): Promise<AccessMenusResponse> {
    await this.ensurePolicy();
    return {
      menus: menusForRole(role, this.cachedMenus),
      abilities: abilitiesForRole(role, this.cachedAbilities),
    };
  }

  async getMatrix(): Promise<AccessMatrixResponse> {
    await this.ensurePolicy();
    return {
      catalog: MENU_CATALOG,
      abilityCatalog: ABILITY_CATALOG,
      roles: [...ACCESS_MATRIX_ROLES],
      matrix: this.cachedMenus,
      abilityMatrix: this.cachedAbilities,
    };
  }

  async updateMatrix(
    menus: AccessMenuMatrix,
    abilities: AccessAbilityMatrix,
  ): Promise<AccessMatrixResponse> {
    const normalizedMenus = this.normalizeMenuMatrix(menus);
    const normalizedAbilities = this.normalizeAbilityMatrix(abilities);
    const policy = await this.ensurePolicy();
    policy.menusJson = normalizedMenus;
    policy.abilitiesJson = normalizedAbilities;
    await this.policyRepo.save(policy);
    this.cachedMenus = normalizedMenus;
    this.cachedAbilities = normalizedAbilities;
    return this.getMatrix();
  }

  /** ADMIN matrix: users × projects (RFC 0048). */
  async getProjectMatrix(): Promise<AccessProjectMatrixResponse> {
    const users = await this.listMatrixUsers();
    const projects = await this.listProjectCatalog();
    const matrix = await this.buildProjectMatrix(users, projects);
    return { users, projects, matrix };
  }

  /**
   * Replace one user's allowed projects. Writes a full row set so
   * "no rows" still means unrestricted for never-edited users.
   */
  async updateUserProjects(
    userId: number,
    projectIds: number[],
  ): Promise<AccessProjectMatrixResponse> {
    const user = await this.usersRepo.findOneBy({ id: userId });
    if (!user) {
      throw new NotFoundException(`User ${userId} not found`);
    }
    if (user.role === 'ADMIN') {
      throw new BadRequestException('Admin always has access to all projects');
    }
    if (user.status !== 'ACTIVE') {
      throw new BadRequestException('Only ACTIVE users can be assigned projects');
    }

    const allProjects = await this.projectsRepo.find({ order: { id: 'ASC' } });
    const allIds = new Set(allProjects.map((p) => p.id));
    const allowed = new Set<number>();
    for (const id of projectIds) {
      if (!allIds.has(id)) {
        throw new BadRequestException(`Unknown projectId ${id}`);
      }
      allowed.add(id);
    }

    await this.projectAccessRepo.delete({ userId });
    const rows = allProjects.map((p) =>
      this.projectAccessRepo.create({
        userId,
        projectId: p.id,
        allowed: allowed.has(p.id),
      }),
    );
    if (rows.length > 0) {
      await this.projectAccessRepo.save(rows);
    }

    return this.getProjectMatrix();
  }

  /** Filter project contracts for the current user (Admin = all). */
  async filterProjectsForUser(
    user: AuthUser,
    projects: Project[],
  ): Promise<Project[]> {
    if (user.role === 'ADMIN') return projects;
    const allowed = await this.allowedProjectIdSet(user.id);
    if (allowed == null) return projects;
    return projects.filter((p) => allowed.has(p.id));
  }

  async assertCanAccessProject(
    user: AuthUser,
    projectId: number,
  ): Promise<void> {
    if (user.role === 'ADMIN') return;
    const allowed = await this.allowedProjectIdSet(user.id);
    if (allowed == null) return;
    if (!allowed.has(projectId)) {
      throw new ForbiddenException('No access to this project');
    }
  }

  /**
   * null = unrestricted (no rows). Otherwise only listed true ids.
   */
  async allowedProjectIdSet(userId: number): Promise<Set<number> | null> {
    const rows = await this.projectAccessRepo.find({ where: { userId } });
    if (rows.length === 0) return null;
    return new Set(rows.filter((r) => r.allowed).map((r) => r.projectId));
  }

  private async listMatrixUsers(): Promise<AccessProjectUser[]> {
    const rows = await this.usersRepo.find({
      where: {
        status: 'ACTIVE',
        role: Not('ADMIN' as UserRole),
      },
      order: { email: 'ASC' },
    });
    return rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
    }));
  }

  private async listProjectCatalog(): Promise<AccessProjectCatalogItem[]> {
    const rows = await this.projectsRepo.find({ order: { id: 'ASC' } });
    return rows.map((p) => ({ id: p.id, name: p.name }));
  }

  private async buildProjectMatrix(
    users: AccessProjectUser[],
    projects: AccessProjectCatalogItem[],
  ): Promise<AccessProjectMatrix> {
    const matrix: AccessProjectMatrix = {};
    if (users.length === 0 || projects.length === 0) {
      for (const u of users) {
        matrix[String(u.id)] = {};
      }
      return matrix;
    }

    const userIds = users.map((u) => u.id);
    const rows = await this.projectAccessRepo.find({
      where: { userId: In(userIds) },
    });
    const byUser = new Map<number, Map<number, boolean>>();
    for (const row of rows) {
      let map = byUser.get(row.userId);
      if (!map) {
        map = new Map();
        byUser.set(row.userId, map);
      }
      map.set(row.projectId, row.allowed);
    }

    for (const u of users) {
      const configured = byUser.get(u.id);
      const flags: Record<string, boolean> = {};
      for (const p of projects) {
        flags[String(p.id)] = configured
          ? configured.get(p.id) === true
          : true;
      }
      matrix[String(u.id)] = flags;
    }
    return matrix;
  }

  private async reloadCache(): Promise<void> {
    const policy = await this.ensurePolicy();
    this.cachedMenus = this.mergeMenus(policy.menusJson);
    this.cachedAbilities = this.mergeAbilities(policy.abilitiesJson);
  }

  private async ensurePolicy(): Promise<AccessPolicy> {
    let policy = await this.policyRepo.findOneBy({ id: POLICY_ID });
    if (!policy) {
      policy = this.policyRepo.create({
        id: POLICY_ID,
        menusJson: defaultAccessMenuMatrix(),
        abilitiesJson: defaultAccessAbilityMatrix(),
      });
      await this.policyRepo.save(policy);
      return policy;
    }
    if (!policy.abilitiesJson) {
      policy.abilitiesJson = defaultAccessAbilityMatrix();
      await this.policyRepo.save(policy);
    }
    return policy;
  }

  private mergeMenus(stored: AccessMenuMatrix): AccessMenuMatrix {
    const defaults = defaultAccessMenuMatrix();
    const merged = { ...defaults };
    for (const role of ACCESS_MATRIX_ROLES) {
      const row = stored?.[role];
      if (!row) continue;
      merged[role] = { ...defaults[role] };
      for (const key of NAV_MENU_KEYS) {
        if (typeof row[key] === 'boolean') {
          merged[role][key] = row[key];
        }
      }
    }
    return merged;
  }

  private mergeAbilities(
    stored: AccessAbilityMatrix | null | undefined,
  ): AccessAbilityMatrix {
    const defaults = defaultAccessAbilityMatrix();
    if (!stored) return defaults;
    const merged = { ...defaults };
    for (const role of ACCESS_MATRIX_ROLES) {
      const row = stored[role];
      if (!row) continue;
      merged[role] = { ...defaults[role] };
      for (const key of FEATURE_ABILITY_KEYS) {
        if (typeof row[key] === 'boolean') {
          merged[role][key] = row[key];
        }
      }
    }
    return merged;
  }

  private normalizeMenuMatrix(input: AccessMenuMatrix): AccessMenuMatrix {
    if (!input || typeof input !== 'object') {
      throw new BadRequestException('matrix is required');
    }
    const defaults = defaultAccessMenuMatrix();
    const out = { ...defaults };
    for (const role of ACCESS_MATRIX_ROLES) {
      const row = input[role];
      if (!row || typeof row !== 'object') {
        throw new BadRequestException(`matrix.${role} is required`);
      }
      out[role] = { ...defaults[role] };
      for (const key of NAV_MENU_KEYS) {
        if (typeof row[key] !== 'boolean') {
          throw new BadRequestException(
            `matrix.${role}.${key as NavMenuKey} must be boolean`,
          );
        }
        out[role][key] = row[key];
      }
    }
    return out;
  }

  private normalizeAbilityMatrix(
    input: AccessAbilityMatrix,
  ): AccessAbilityMatrix {
    if (!input || typeof input !== 'object') {
      throw new BadRequestException('abilityMatrix is required');
    }
    const defaults = defaultAccessAbilityMatrix();
    const out = { ...defaults };
    for (const role of ACCESS_MATRIX_ROLES) {
      const row = input[role];
      if (!row || typeof row !== 'object') {
        throw new BadRequestException(`abilityMatrix.${role} is required`);
      }
      out[role] = { ...defaults[role] };
      for (const key of FEATURE_ABILITY_KEYS) {
        if (typeof row[key] !== 'boolean') {
          throw new BadRequestException(
            `abilityMatrix.${role}.${key as FeatureAbilityKey} must be boolean`,
          );
        }
        out[role][key] = row[key];
      }
    }
    return out;
  }
}
