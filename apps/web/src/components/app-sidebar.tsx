import { useEffect, useId, useState } from 'react';
import {
  ChevronRight,
  ClipboardList,
  Columns3,
  FolderGit2,
  GitBranch,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Network,
  Plus,
  Settings2,
  ShieldAlert,
  Table2,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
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
import { useAuth } from '@web/auth/AuthContext';

type NavVisibility = {
  canCreateFeature: boolean;
  isAdmin: boolean;
};

type NavLinkItem = {
  kind: 'link';
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  /** When set, item is shown only if the predicate returns true. */
  visible?: (ctx: NavVisibility) => boolean;
};

type NavSubItem = {
  kind: 'submenu';
  id: string;
  label: string;
  icon: LucideIcon;
  /** Primary destination when the parent row is activated (icon mode / Enter). */
  to: string;
  matchPrefix: string;
  children: Array<{
    to: string;
    label: string;
    icon?: LucideIcon;
    end?: boolean;
    visible?: (ctx: NavVisibility) => boolean;
  }>;
};

type NavItem = NavLinkItem | NavSubItem;

type NavCategory = {
  id: string;
  label: string;
  items: NavItem[];
};

const navCategories: NavCategory[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      { kind: 'link', to: '/', label: 'Home', icon: LayoutDashboard, end: true },
      { kind: 'link', to: '/board', label: 'Board', icon: Columns3, end: true },
    ],
  },
  {
    id: 'delivery',
    label: 'Delivery',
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
            end: true,
          },
          {
            to: '/features/new',
            label: 'New feature',
            icon: Plus,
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
        end: true,
      },
      {
        kind: 'link',
        to: '/lifecycle',
        label: 'Lifecycle',
        icon: GitBranch,
        end: true,
      },
      {
        kind: 'link',
        to: '/graph',
        label: 'Dependency graph',
        icon: Network,
        end: true,
      },
    ],
  },
  {
    id: 'process',
    label: 'Process',
    items: [
      {
        kind: 'link',
        to: '/decisions',
        label: 'Decisions needed',
        icon: ListTodo,
        end: true,
      },
      {
        kind: 'link',
        to: '/ambiguity',
        label: 'Ambiguity tracking',
        icon: Table2,
        end: true,
      },
    ],
  },
  {
    id: 'quality',
    label: 'Quality',
    items: [
      {
        kind: 'link',
        to: '/inventory',
        label: 'Test inventory',
        icon: ShieldAlert,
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
        end: true,
        visible: (ctx) => ctx.isAdmin,
      },
      {
        kind: 'link',
        to: '/settings',
        label: 'Settings',
        icon: Settings2,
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
  const inSection = pathname === item.matchPrefix || pathname.startsWith(`${item.matchPrefix}/`);
  const [open, setOpen] = useState(inSection);

  useEffect(() => {
    if (inSection) setOpen(true);
  }, [inSection]);

  const children = item.children.filter(
    (child) => child.visible?.(visibility) ?? true,
  );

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
  const location = useLocation();
  const pathname = location.pathname;
  const visibility: NavVisibility = {
    canCreateFeature: ability.can('create', 'Feature'),
    isAdmin: ability.can('manage', 'User'),
  };

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="Scoutbook home">
              <NavLink to="/" end>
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
        {navCategories.map((category, index) => (
          <SidebarGroup key={category.id}>
            {index > 0 ? <SidebarSeparator className="mb-2" /> : null}
            <SidebarGroupLabel>{category.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {category.items.map((item) => {
                  if (item.kind === 'link') {
                    if (item.visible && !item.visible(visibility)) {
                      return null;
                    }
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
        ))}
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
