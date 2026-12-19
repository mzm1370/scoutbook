import { useEffect, useId, useState } from 'react';
import {
  ChevronRight,
  ClipboardList,
  Columns3,
  Eye,
  FolderGit2,
  GitBranch,
  KeyRound,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Network,
  Plus,
  Settings2,
  Shield,
  ShieldAlert,
  Table2,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import type { AnyNavMenuKey } from '@scoutbook/types';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  SidebarSeparator,
} from '@scoutbook/ui/components/sidebar';
import { useAbility } from '@web/auth/AbilityContext';
import { useAccessMenus } from '@web/auth/AccessMenusContext';
import { useAuth } from '@web/auth/AuthContext';

type NavVisibility = {
  canCreateFeature: boolean;
  isAdmin: boolean;
  menus: Set<AnyNavMenuKey>;
};

type NavLinkItem = {
  kind: 'link';
  to: string;
  label: string;
  icon: LucideIcon;
  menuKey: AnyNavMenuKey;
  end?: boolean;
  /** Extra gate beyond menuKey (e.g. CASL create Feature). */
  visible?: (ctx: NavVisibility) => boolean;
};

type NavSubItem = {
  kind: 'submenu';
  id: string;
  label: string;
  icon: LucideIcon;
  to: string;
  matchPrefix: string;
  children: Array<{
    to: string;
    label: string;
    menuKey: AnyNavMenuKey;
    icon?: LucideIcon;
    end?: boolean;
    visible?: (ctx: NavVisibility) => boolean;
  }>;
};

type NavItem = NavLinkItem | NavSubItem;

type NavCategory = {
  id: string;
  label: string;
  /** When true, category is hidden for ADMIN (ops System-only — RFC 0047). */
  hideForAdmin?: boolean;
  items: NavItem[];
};

const navCategories: NavCategory[] = [
  {
    id: 'overview',
    label: 'Overview',
    hideForAdmin: true,
    items: [
      {
        kind: 'link',
        to: '/',
        label: 'Home',
        icon: LayoutDashboard,
        menuKey: 'home',
        end: true,
      },
      {
        kind: 'link',
        to: '/board',
        label: 'Board',
        icon: Columns3,
        menuKey: 'board',
        end: true,
      },
    ],
  },
  {
    id: 'delivery',
    label: 'Delivery',
    hideForAdmin: true,
    items: [
      {
        kind: 'submenu',
        id: 'features',
        label: 'Features',
        icon: ClipboardList,
        to: '/features',
        matchPrefix: '/features',
        children: [
          {
            to: '/features',
            label: 'All features',
            icon: ClipboardList,
            menuKey: 'features',
            end: true,
          },
          {
            to: '/features/new',
            label: 'New feature',
            icon: Plus,
            menuKey: 'features.new',
            end: true,
            visible: (ctx) => ctx.canCreateFeature,
          },
        ],
      },
      {
        kind: 'link',
        to: '/import',
        label: 'Repo Scout',
        icon: FolderGit2,
        menuKey: 'import',
        end: true,
      },
      {
        kind: 'link',
        to: '/lifecycle',
        label: 'Lifecycle',
        icon: GitBranch,
        menuKey: 'lifecycle',
        end: true,
      },
      {
        kind: 'link',
        to: '/graph',
        label: 'Dependency graph',
        icon: Network,
        menuKey: 'graph',
        end: true,
      },
    ],
  },
  {
    id: 'process',
    label: 'Process',
    hideForAdmin: true,
    items: [
      {
        kind: 'link',
        to: '/decisions',
        label: 'Decisions needed',
        icon: ListTodo,
        menuKey: 'decisions',
        end: true,
      },
      {
        kind: 'link',
        to: '/ambiguity',
        label: 'Ambiguity tracking',
        icon: Table2,
        menuKey: 'ambiguity',
        end: true,
      },
    ],
  },
  {
    id: 'quality',
    label: 'Quality',
    hideForAdmin: true,
    items: [
      {
        kind: 'link',
        to: '/inventory',
        label: 'Test inventory',
        icon: ShieldAlert,
        menuKey: 'inventory',
        end: true,
      },
    ],
  },
  {
    id: 'system',
    label: 'System',
    items: [
      {
        kind: 'link',
        to: '/users',
        label: 'Users',
        icon: Users,
        menuKey: 'users',
        end: true,
        visible: (ctx) => ctx.isAdmin,
      },
      {
        kind: 'submenu',
        id: 'access',
        label: 'Access',
        icon: KeyRound,
        to: '/access/menus',
        matchPrefix: '/access',
        children: [
          {
            to: '/access/menus',
            label: 'Menus',
            icon: Eye,
            menuKey: 'access',
            end: true,
            visible: (ctx) => ctx.isAdmin,
          },
          {
            to: '/access/permissions',
            label: 'Permissions',
            icon: Shield,
            menuKey: 'access',
            end: true,
            visible: (ctx) => ctx.isAdmin,
          },
          {
            to: '/access/projects',
            label: 'Projects',
            icon: FolderGit2,
            menuKey: 'access',
            end: true,
            visible: (ctx) => ctx.isAdmin,
          },
        ],
      },
      {
        kind: 'link',
        to: '/settings',
        label: 'Settings',
        icon: Settings2,
        menuKey: 'settings',
        end: true,
        visible: (ctx) => ctx.isAdmin,
      },
    ],
  },
];

function pathIsActive(
  pathname: string,
  to: string,
  end?: boolean,
): boolean {
  if (end) return pathname === to;
  return pathname === to || pathname.startsWith(`${to}/`);
}

function linkVisible(item: NavLinkItem, visibility: NavVisibility): boolean {
  if (!visibility.menus.has(item.menuKey)) return false;
  return item.visible?.(visibility) ?? true;
}

function NavLinkRow({
  item,
  pathname,
}: {
  item: NavLinkItem;
  pathname: string;
}) {
  const Icon = item.icon;
  const active = pathIsActive(pathname, item.to, item.end);
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={item.label}>
        <NavLink
          to={item.to}
          end={item.end}
          aria-current={active ? 'page' : undefined}
        >
          <Icon aria-hidden />
          <span>{item.label}</span>
        </NavLink>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

function NavSubmenu({
  item,
  pathname,
  visibility,
}: {
  item: NavSubItem;
  pathname: string;
  visibility: NavVisibility;
}) {
  const Icon = item.icon;
  const panelId = useId();
  const inSection =
    pathname === item.matchPrefix ||
    pathname.startsWith(`${item.matchPrefix}/`);
  const [open, setOpen] = useState(inSection);

  useEffect(() => {
    if (inSection) setOpen(true);
  }, [inSection]);

  const children = item.children.filter((child) => {
    if (!visibility.menus.has(child.menuKey)) return false;
    return child.visible?.(visibility) ?? true;
  });

  if (children.length === 0) return null;

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        asChild
        isActive={inSection}
        tooltip={item.label}
        className="pr-8"
      >
        <NavLink
          to={item.to}
          end
          aria-current={pathname === item.to ? 'page' : undefined}
        >
          <Icon aria-hidden />
          <span>{item.label}</span>
        </NavLink>
      </SidebarMenuButton>
      <button
        type="button"
        className="absolute top-1.5 right-1 flex aspect-square w-5 items-center justify-center rounded-md text-sidebar-foreground outline-hidden ring-sidebar-ring hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 group-data-[collapsible=icon]:hidden"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? `Collapse ${item.label}` : `Expand ${item.label}`}
        onClick={() => setOpen((value) => !value)}
      >
        <ChevronRight
          aria-hidden
          className={`size-4 transition-transform duration-200 ${open ? 'rotate-90' : ''}`}
        />
      </button>
      {open ? (
        <SidebarMenuSub id={panelId}>
          {children.map((child) => {
            const ChildIcon = child.icon;
            const active = pathIsActive(pathname, child.to, child.end);
            return (
              <SidebarMenuSubItem key={child.to}>
                <SidebarMenuSubButton asChild isActive={active} size="sm">
                  <NavLink
                    to={child.to}
                    end={child.end}
                    aria-current={active ? 'page' : undefined}
                  >
                    {ChildIcon ? <ChildIcon aria-hidden /> : null}
                    <span>{child.label}</span>
                  </NavLink>
                </SidebarMenuSubButton>
              </SidebarMenuSubItem>
            );
          })}
        </SidebarMenuSub>
      ) : null}
    </SidebarMenuItem>
  );
}

export function AppSidebar() {
  const { logout } = useAuth();
  const ability = useAbility();
  const { menus } = useAccessMenus();
  const location = useLocation();
  const pathname = location.pathname;
  const visibility: NavVisibility = {
    canCreateFeature: ability.can('create', 'Feature'),
    isAdmin: ability.can('manage', 'AccessPolicy'),
    menus,
  };

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="Scoutbook home">
              <NavLink to={visibility.isAdmin ? '/users' : '/'} end>
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground text-xs font-bold tracking-tight">
                  SB
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold tracking-tight">
                    Scoutbook
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    Written decisions
                  </span>
                </div>
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {navCategories.map((category, index) => {
          if (category.hideForAdmin && visibility.isAdmin) {
            return null;
          }

          const visibleItems = category.items.filter((item) => {
            if (item.kind === 'link') {
              return linkVisible(item, visibility);
            }
            return item.children.some((child) => {
              if (!visibility.menus.has(child.menuKey)) return false;
              return child.visible?.(visibility) ?? true;
            });
          });

          if (visibleItems.length === 0) return null;

          const shownBefore = navCategories
            .slice(0, index)
            .some((c) => {
              if (c.hideForAdmin && visibility.isAdmin) return false;
              return c.items.some((item) => {
                if (item.kind === 'link') return linkVisible(item, visibility);
                return item.children.some((child) => {
                  if (!visibility.menus.has(child.menuKey)) return false;
                  return child.visible?.(visibility) ?? true;
                });
              });
            });

          return (
            <SidebarGroup key={category.id}>
              {shownBefore ? <SidebarSeparator className="mb-2" /> : null}
              <SidebarGroupLabel>{category.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {visibleItems.map((item) => {
                    if (item.kind === 'link') {
                      return (
                        <NavLinkRow
                          key={item.to}
                          item={item}
                          pathname={pathname}
                        />
                      );
                    }
                    return (
                      <NavSubmenu
                        key={item.id}
                        item={item}
                        pathname={pathname}
                        visibility={visibility}
                      />
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={logout} tooltip="Sign out">
              <LogOut aria-hidden />
              <span>Sign out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
