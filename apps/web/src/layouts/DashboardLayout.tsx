import { Outlet, useLocation } from 'react-router-dom';
import {
  SidebarInset,
  SidebarProvider,
} from '@scoutbook/ui/components/sidebar';
import { TooltipProvider } from '@scoutbook/ui/components/tooltip';
import { AppHeader } from '@web/components/app-header';
import { AppSidebar } from '@web/components/app-sidebar';

function crumbForPath(pathname: string) {
  if (pathname === '/') return 'Home';
  if (pathname.startsWith('/features/new')) return 'Delivery / New feature';
  if (pathname.match(/^\/features\/\d+/)) return 'Delivery / Feature';
  if (pathname.startsWith('/features')) return 'Delivery / Features';
  if (pathname.startsWith('/import')) return 'Delivery / Repo Scout';
  if (pathname.startsWith('/board')) return 'Overview / Board';
  if (pathname.startsWith('/lifecycle')) return 'Delivery / Lifecycle';
  if (pathname.startsWith('/graph')) return 'Delivery / Dependency graph';
  if (pathname.startsWith('/decisions')) return 'Process / Decisions needed';
  if (pathname.startsWith('/ambiguity')) return 'Process / Ambiguity tracking';
  if (pathname.startsWith('/inventory')) return 'Quality / Test inventory';
  if (pathname.startsWith('/users')) return 'System / Users';
  if (pathname.startsWith('/settings/ai')) return 'Account / AI key';
  if (pathname.startsWith('/settings')) return 'System / Settings';
  return 'Workspace';
}

export function DashboardLayout() {
  const { pathname } = useLocation();

  return (
    <TooltipProvider>
      <SidebarProvider className="min-w-0 overflow-x-hidden">
        <AppSidebar />
        <SidebarInset className="min-w-0 overflow-x-hidden">
          <AppHeader crumb={crumbForPath(pathname)} />
          <div className="flex w-full min-w-0 max-w-full flex-1 flex-col gap-4 overflow-x-hidden p-3 sm:gap-6 sm:p-4 md:p-6">
            <Outlet />
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
