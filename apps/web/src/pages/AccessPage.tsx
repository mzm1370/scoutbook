import {
  Check,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
  Shield,
  ShieldOff,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Navigate,
  Outlet,
  useLocation,
  useOutletContext,
} from 'react-router-dom';
import {
  ACCESS_MATRIX_ROLES,
  FEATURE_ABILITY_KEYS,
  NAV_MENU_KEYS,
  defaultAccessAbilityMatrix,
  defaultAccessMenuMatrix,
  type AccessAbilityCatalogItem,
  type AccessAbilityMatrix,
  type AccessMenuCatalogItem,
  type AccessMenuMatrix,
  type AccessMatrixRole,
  type FeatureAbilityKey,
  type NavMenuKey,
} from '@scoutbook/types';
import { Badge } from '@scoutbook/ui/components/badge';
import { Button } from '@scoutbook/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@scoutbook/ui/components/card';
import { useAbility } from '@web/auth/AbilityContext';
import { useAccessMenus } from '@web/auth/AccessMenusContext';
import { useAuth } from '@web/auth/AuthContext';
import { ConfirmDialog } from '@web/components/confirm-dialog';
import { PageHeader } from '@web/components/page-header';
import { accessApi, notifySuccess } from '@web/lib/api';
import { startEffectAsync } from '@web/lib/effect-async';
import { ROLE_LABELS } from '@web/lib/labels';

const ROLE_HINTS: Record<AccessMatrixRole, string> = {
  PO: 'Creates features and owns delivery decisions',
  PM: 'Advances stages and manages process gates',
  DEVELOPER: 'Implements features and stage artifacts',
  QA: 'Quality checks and test inventory',
  DESIGNER: 'UX design and related stage work',
  TECH_LEAD: 'RACI, architecture, and process leads',
};

type FlagGroup<K extends string> = {
  id: string;
  label: string;
  hint: string;
  items: Array<{ key: K; hint: string }>;
};

type AccessOutletContext = {
  selectedRole: AccessMatrixRole;
  matrix: AccessMenuMatrix;
  abilityMatrix: AccessAbilityMatrix;
  menuLabel: (key: NavMenuKey) => string;
  abilityLabel: (key: FeatureAbilityKey) => string;
  toggleMenu: (role: AccessMatrixRole, key: NavMenuKey) => void;
  setRoleMenus: (role: AccessMatrixRole, enabled: boolean) => void;
  resetRoleMenus: (role: AccessMatrixRole) => void;
  toggleAbility: (role: AccessMatrixRole, key: FeatureAbilityKey) => void;
  setRoleAbilities: (role: AccessMatrixRole, enabled: boolean) => void;
  resetRoleAbilities: (role: AccessMatrixRole) => void;
};

/** Sidebar-aligned groups so admins edit menus the way the nav is organized. */
const MENU_GROUPS: FlagGroup<NavMenuKey>[] = [
  {
    id: 'overview',
    label: 'Overview',
    hint: 'Home and board for the active project',
    items: [
      { key: 'home', hint: 'Dashboard landing' },
      { key: 'board', hint: '8-stage Kanban' },
    ],
  },
  {
    id: 'delivery',
    label: 'Delivery',
    hint: 'Features, import, lifecycle, and graph',
    items: [
      { key: 'features', hint: 'Feature list' },
      { key: 'features.new', hint: 'Create feature form (usually PO)' },
      { key: 'import', hint: 'Repo Scout import' },
      { key: 'lifecycle', hint: 'Stage timeline view' },
      { key: 'graph', hint: 'Dependency graph' },
    ],
  },
  {
    id: 'process',
    label: 'Process',
    hint: 'Decisions and ambiguity queues',
    items: [
      { key: 'decisions', hint: 'Decisions needed' },
      { key: 'ambiguity', hint: 'Ambiguity tracking' },
    ],
  },
  {
    id: 'quality',
    label: 'Quality',
    hint: 'Test inventory',
    items: [{ key: 'inventory', hint: 'Test inventory' }],
  },
];

/** Feature ability groups aligned to how permissions are used. */
const ABILITY_GROUPS: FlagGroup<FeatureAbilityKey>[] = [
  {
    id: 'feature-lifecycle',
    label: 'Feature lifecycle',
    hint: 'Create, advance stage, and update track/risk',
    items: [
      { key: 'create.Feature', hint: 'Create a new feature (usually PO)' },
      { key: 'advance.Feature', hint: 'Move feature forward one stage' },
      { key: 'update.Feature', hint: 'Edit track and risk before Implementation' },
    ],
  },
  {
    id: 'process-gates',
    label: 'Process gates',
    hint: 'RACI and RFC accept decisions',
    items: [
      { key: 'manage.Raci', hint: 'Edit RACI assignments' },
      { key: 'accept.Rfc', hint: 'Mark RFC check/document accepted' },
    ],
  },
  {
    id: 'artifacts',
    label: 'Artifacts & quality',
    hint: 'Stage records, graph links, and test inventory',
    items: [
      {
        key: 'update.StageArtifacts',
        hint: 'Edit scouting, UX, test plan, logs, checklists',
      },
      {
        key: 'manage.FeatureRelation',
        hint: 'Add or remove dependency-graph links',
      },
      {
        key: 'manage.TestInventory',
        hint: 'Create or update test inventory rows',
      },
    ],
  },
];

function useAccessSection(): 'menus' | 'permissions' | 'projects' {
  const { pathname } = useLocation();
  if (pathname.includes('/access/projects')) return 'projects';
  if (pathname.includes('/access/permissions')) return 'permissions';
  return 'menus';
}

/** Admin Access shell — Menus / Permissions via nested routes (RFC 0047). */
export function AccessPage() {
  const { token } = useAuth();
  const ability = useAbility();
  const { refresh: refreshAccess } = useAccessMenus();
  const isAdmin = ability.can('manage', 'AccessPolicy');
  const section = useAccessSection();

  const [catalog, setCatalog] = useState<AccessMenuCatalogItem[]>([]);
  const [abilityCatalog, setAbilityCatalog] = useState<
    AccessAbilityCatalogItem[]
  >([]);
  const [matrix, setMatrix] = useState<AccessMenuMatrix>(() =>
    defaultAccessMenuMatrix(),
  );
  const [abilityMatrix, setAbilityMatrix] = useState<AccessAbilityMatrix>(() =>
    defaultAccessAbilityMatrix(),
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<AccessMatrixRole>('PO');

  useEffect(() => {
    if (!token || !isAdmin) return;
    return startEffectAsync(async (signal) => {
      setLoading(true);
      try {
        const result = await accessApi.getMatrix(token);
        if (!signal.aborted) {
          setCatalog(result.catalog);
          setAbilityCatalog(result.abilityCatalog);
          setMatrix(result.matrix);
          setAbilityMatrix(result.abilityMatrix);
        }
      } catch {
        // toast
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    });
  }, [token, isAdmin]);

  if (!isAdmin) {
    return <Navigate to="/" replace />;
  }

  if (section === 'projects') {
    return <Outlet />;
  }

  function toggleMenu(role: AccessMatrixRole, key: NavMenuKey) {
    setMatrix((prev) => ({
      ...prev,
      [role]: { ...prev[role], [key]: !prev[role][key] },
    }));
  }

  function setRoleMenus(role: AccessMatrixRole, enabled: boolean) {
    setMatrix((prev) => {
      const next = { ...prev[role] };
      for (const key of NAV_MENU_KEYS) {
        next[key] = enabled;
      }
      return { ...prev, [role]: next };
    });
  }

  function resetRoleMenus(role: AccessMatrixRole) {
    const defaults = defaultAccessMenuMatrix();
    setMatrix((prev) => ({ ...prev, [role]: { ...defaults[role] } }));
  }

  function toggleAbility(role: AccessMatrixRole, key: FeatureAbilityKey) {
    setAbilityMatrix((prev) => ({
      ...prev,
      [role]: { ...prev[role], [key]: !prev[role][key] },
    }));
  }

  function setRoleAbilities(role: AccessMatrixRole, enabled: boolean) {
    setAbilityMatrix((prev) => {
      const next = { ...prev[role] };
      for (const key of FEATURE_ABILITY_KEYS) {
        next[key] = enabled;
      }
      return { ...prev, [role]: next };
    });
  }

  function resetRoleAbilities(role: AccessMatrixRole) {
    const defaults = defaultAccessAbilityMatrix();
    setAbilityMatrix((prev) => ({ ...prev, [role]: { ...defaults[role] } }));
  }

  async function save() {
    if (!token) return;
    setSaving(true);
    try {
      const result = await accessApi.updateMatrix(token, {
        matrix,
        abilityMatrix,
      });
      setMatrix(result.matrix);
      setAbilityMatrix(result.abilityMatrix);
      setCatalog(result.catalog);
      setAbilityCatalog(result.abilityCatalog);
      refreshAccess();
      notifySuccess('Access saved');
      setConfirmOpen(false);
    } catch {
      // toast
    } finally {
      setSaving(false);
    }
  }

  const menuLabel = (key: NavMenuKey) =>
    catalog.find((c) => c.key === key)?.label ?? key;
  const abilityLabel = (key: FeatureAbilityKey) =>
    abilityCatalog.find((c) => c.key === key)?.label ?? key;

  const outletContext: AccessOutletContext = {
    selectedRole,
    matrix,
    abilityMatrix,
    menuLabel,
    abilityLabel,
    toggleMenu,
    setRoleMenus,
    resetRoleMenus,
    toggleAbility,
    setRoleAbilities,
    resetRoleAbilities,
  };

  return (
    <>
      <PageHeader
        title={section === 'menus' ? 'Access · Menus' : 'Access · Permissions'}
        description={
          section === 'menus'
            ? 'Choose which sidebar items each role can see.'
            : 'Choose which feature actions each role may perform.'
        }
      />

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="mx-auto grid w-full min-w-0 max-w-5xl gap-4">
          <RolePicker
            selectedRole={selectedRole}
            onSelectRole={setSelectedRole}
            menuMatrix={matrix}
            abilityMatrix={abilityMatrix}
          />

          <Outlet context={outletContext} />

          <div className="flex w-full justify-end">
            <Button
              type="button"
              className="min-h-11 w-full touch-manipulation sm:w-auto"
              disabled={saving}
              onClick={() => setConfirmOpen(true)}
            >
              {saving ? <Loader2 className="size-4 animate-spin" /> : null}
              Save access
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!saving) setConfirmOpen(open);
        }}
        title="Save access?"
        description="Menu visibility and feature permissions will apply on next navigation / API call."
        confirmLabel="Save"
        busy={saving}
        onConfirm={() => void save()}
      />
    </>
  );
}

export function AccessMenusSection() {
  const ctx = useOutletContext<AccessOutletContext>();
  return (
    <RoleFlagEditor
      title="Sidebar menus"
      description="Show or hide the same groups this role sees in the sidebar. Admin always gets System only (Users, Settings, Access) — not listed here."
      selectedRole={ctx.selectedRole}
      allKeys={NAV_MENU_KEYS}
      groups={MENU_GROUPS}
      flags={ctx.matrix[ctx.selectedRole]}
      labelFor={ctx.menuLabel}
      unitLabel="menus"
      onLabel="Visible"
      offLabel="Hidden"
      OnIcon={Eye}
      OffIcon={EyeOff}
      enableAllLabel="Show all"
      disableAllLabel="Hide all"
      onToggle={ctx.toggleMenu}
      onEnableAll={(role) => ctx.setRoleMenus(role, true)}
      onDisableAll={(role) => ctx.setRoleMenus(role, false)}
      onResetDefaults={ctx.resetRoleMenus}
    />
  );
}

export function AccessPermissionsSection() {
  const ctx = useOutletContext<AccessOutletContext>();
  return (
    <RoleFlagEditor
      title="Feature permissions"
      description="What this role may do in the API and UI. Admin ops abilities stay fixed and are not listed here."
      selectedRole={ctx.selectedRole}
      allKeys={FEATURE_ABILITY_KEYS}
      groups={ABILITY_GROUPS}
      flags={ctx.abilityMatrix[ctx.selectedRole]}
      labelFor={ctx.abilityLabel}
      unitLabel="permissions"
      onLabel="Allowed"
      offLabel="Denied"
      OnIcon={Shield}
      OffIcon={ShieldOff}
      enableAllLabel="Allow all"
      disableAllLabel="Deny all"
      onToggle={ctx.toggleAbility}
      onEnableAll={(role) => ctx.setRoleAbilities(role, true)}
      onDisableAll={(role) => ctx.setRoleAbilities(role, false)}
      onResetDefaults={ctx.resetRoleAbilities}
    />
  );
}

function RolePicker({
  selectedRole,
  onSelectRole,
  menuMatrix,
  abilityMatrix,
}: {
  selectedRole: AccessMatrixRole;
  onSelectRole: (role: AccessMatrixRole) => void;
  menuMatrix: AccessMenuMatrix;
  abilityMatrix: AccessAbilityMatrix;
}) {
  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader className="gap-2 px-4 sm:px-6">
        <CardTitle className="text-base">Who are you editing?</CardTitle>
        <CardDescription>
          Choose a role first. The same choice applies on Menus and
          Permissions. Tap a row to switch.
        </CardDescription>
      </CardHeader>
      <CardContent className="px-4 sm:px-6">
        <div className="mb-3 rounded-lg border border-border/80 bg-muted/30 px-3 py-2.5 sm:px-4">
          <p className="text-xs font-medium text-muted-foreground">
            Currently editing
          </p>
          <p className="text-sm font-semibold text-foreground">
            {ROLE_LABELS[selectedRole]}
          </p>
        </div>
        <ul
          className="divide-y divide-border/60 overflow-hidden rounded-lg border border-border/80"
          role="listbox"
          aria-label="Role for access editing"
        >
          {ACCESS_MATRIX_ROLES.map((role) => {
            const menusOn = NAV_MENU_KEYS.filter((key) => menuMatrix[role][key])
              .length;
            const permsOn = FEATURE_ABILITY_KEYS.filter(
              (key) => abilityMatrix[role][key],
            ).length;
            const selected = role === selectedRole;
            return (
              <li key={role}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => onSelectRole(role)}
                  className={[
                    'flex w-full min-w-0 touch-manipulation items-start gap-3 px-3 py-3 text-left transition-colors sm:px-4',
                    selected
                      ? 'bg-primary/10'
                      : 'bg-card hover:bg-muted/50',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full border',
                      selected
                        ? 'border-primary/40 bg-primary text-primary-foreground'
                        : 'border-border bg-background text-muted-foreground',
                    ].join(' ')}
                  >
                    {selected ? (
                      <Check className="size-4" aria-hidden />
                    ) : (
                      <UserRound className="size-4" aria-hidden />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold break-words">
                      {ROLE_LABELS[role]}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground break-words">
                      {ROLE_HINTS[role]}
                    </span>
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      <Badge variant="outline">
                        Menus {menusOn}/{NAV_MENU_KEYS.length}
                      </Badge>
                      <Badge variant="outline">
                        Permissions {permsOn}/{FEATURE_ABILITY_KEYS.length}
                      </Badge>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

function RoleFlagEditor<K extends string>({
  title,
  description,
  selectedRole,
  allKeys,
  groups,
  flags,
  labelFor,
  unitLabel,
  onLabel,
  offLabel,
  OnIcon,
  OffIcon,
  enableAllLabel,
  disableAllLabel,
  onToggle,
  onEnableAll,
  onDisableAll,
  onResetDefaults,
}: {
  title: string;
  description: string;
  selectedRole: AccessMatrixRole;
  allKeys: readonly K[];
  groups: FlagGroup<K>[];
  flags: Record<K, boolean>;
  labelFor: (key: K) => string;
  unitLabel: string;
  onLabel: string;
  offLabel: string;
  OnIcon: LucideIcon;
  OffIcon: LucideIcon;
  enableAllLabel: string;
  disableAllLabel: string;
  onToggle: (role: AccessMatrixRole, key: K) => void;
  onEnableAll: (role: AccessMatrixRole) => void;
  onDisableAll: (role: AccessMatrixRole) => void;
  onResetDefaults: (role: AccessMatrixRole) => void;
}) {
  const enabledCount = allKeys.filter((key) => flags[key]).length;
  const total = allKeys.length;

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader className="gap-2 px-4 sm:px-6">
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 px-4 sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <p className="min-w-0 text-sm text-muted-foreground">
            Editing{' '}
            <span className="font-medium text-foreground">
              {ROLE_LABELS[selectedRole]}
            </span>
            {' — '}
            {enabledCount} of {total} {unitLabel} on
          </p>
          <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 touch-manipulation sm:min-h-9"
              onClick={() => onEnableAll(selectedRole)}
            >
              {enableAllLabel}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 touch-manipulation sm:min-h-9"
              onClick={() => onDisableAll(selectedRole)}
            >
              {disableAllLabel}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-11 touch-manipulation sm:min-h-9"
              onClick={() => onResetDefaults(selectedRole)}
            >
              <RotateCcw className="size-3.5" />
              Defaults
            </Button>
          </div>
        </div>

        <div className="grid gap-4">
          {groups.map((group) => {
            const groupOn = group.items.filter((item) => flags[item.key])
              .length;
            return (
              <section
                key={group.id}
                className="min-w-0 rounded-lg border border-border/80 bg-muted/20"
              >
                <div className="flex flex-col gap-1 border-b border-border/60 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold">{group.label}</h3>
                    <p className="text-xs text-muted-foreground">
                      {group.hint}
                    </p>
                  </div>
                  <Badge variant="outline" className="w-fit">
                    {groupOn}/{group.items.length} on
                  </Badge>
                </div>
                <ul className="divide-y divide-border/60">
                  {group.items.map((item) => {
                    const on = flags[item.key];
                    return (
                      <li key={item.key}>
                        <button
                          type="button"
                          onClick={() => onToggle(selectedRole, item.key)}
                          aria-pressed={on}
                          aria-label={`${ROLE_LABELS[selectedRole]} — ${labelFor(item.key)} ${on ? onLabel : offLabel}`}
                          className="flex w-full min-w-0 touch-manipulation items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-muted/50 sm:px-4"
                        >
                          <span
                            className={[
                              'flex size-10 shrink-0 items-center justify-center rounded-full border',
                              on
                                ? 'border-primary/30 bg-primary/10 text-primary'
                                : 'border-border bg-background text-muted-foreground',
                            ].join(' ')}
                          >
                            {on ? (
                              <OnIcon className="size-4" aria-hidden />
                            ) : (
                              <OffIcon className="size-4" aria-hidden />
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium break-words">
                              {labelFor(item.key)}
                            </span>
                            <span className="block text-xs text-muted-foreground break-words">
                              {item.hint}
                            </span>
                          </span>
                          <span
                            className={[
                              'inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium',
                              on
                                ? 'bg-primary/10 text-primary'
                                : 'bg-muted text-muted-foreground',
                            ].join(' ')}
                          >
                            {on ? (
                              <Check className="size-3" aria-hidden />
                            ) : null}
                            {on ? onLabel : offLabel}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
