import { ChevronsUpDown, KeyRound, LogOut } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Avatar, AvatarFallback } from '@scoutbook/ui/components/avatar';
import { Badge } from '@scoutbook/ui/components/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@scoutbook/ui/components/dropdown-menu';
import { Separator } from '@scoutbook/ui/components/separator';
import { SidebarTrigger } from '@scoutbook/ui/components/sidebar';
import { useAuth } from '@web/auth/AuthContext';
import { ProjectSwitcher } from '@web/components/project-switcher';
import { ROLE_LABELS } from '@web/lib/labels';

function initials(email: string) {
  const local = email.split('@')[0] ?? email;
  return local.slice(0, 2).toUpperCase();
}

export function AppHeader({ crumb }: { crumb?: string }) {
  const { user, logout } = useAuth();

  return (
    <header className="sticky top-0 z-20 flex h-14 min-w-0 shrink-0 items-center gap-1.5 overflow-x-hidden border-b bg-background/90 px-2 backdrop-blur supports-backdrop-filter:bg-background/70 sm:gap-3 sm:px-4">
      <SidebarTrigger className="-ml-0.5 size-9 shrink-0 touch-manipulation" />
      <Separator orientation="vertical" className="mr-1 hidden h-4 sm:block" />
      <div className="hidden min-w-0 flex-1 items-center gap-2 sm:flex">
        <p className="truncate text-sm text-muted-foreground">
          {crumb ?? 'Workspace'}
        </p>
      </div>
      <div className="min-w-0 flex-1 sm:hidden" aria-hidden />
      <ProjectSwitcher />

      {user ? (
        <DropdownMenu>
          <DropdownMenuTrigger className="flex h-10 min-h-10 items-center gap-2 rounded-lg border px-2.5 text-left outline-none touch-manipulation hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50">
            <Avatar size="sm">
              <AvatarFallback>{initials(user.email)}</AvatarFallback>
            </Avatar>
            <div className="hidden min-w-0 sm:grid">
              <span className="truncate text-sm font-medium leading-none">
                {user.email}
              </span>
              <span className="mt-0.5 text-xs leading-none text-muted-foreground">
                {user.role}
              </span>
            </div>
            <ChevronsUpDown className="hidden size-4 text-muted-foreground sm:block" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col gap-1.5">
                <span className="truncate text-sm font-medium">{user.email}</span>
                <Badge variant="secondary" className="w-fit">
                  {ROLE_LABELS[user.role] ?? user.role}
                </Badge>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/settings/ai">
                <KeyRound />
                AI key
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={logout}>
              <LogOut />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </header>
  );
}
