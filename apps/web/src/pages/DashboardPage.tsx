import { Link, Navigate } from 'react-router-dom';
import {
  ArrowRight,
  ClipboardList,
  Columns3,
  GitBranch,
  ListTodo,
  Network,
  Settings2,
} from 'lucide-react';
import { Button } from '@scoutbook/ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@scoutbook/ui/components/card';
import { useAbility } from '@web/auth/AbilityContext';
import { useAuth } from '@web/auth/AuthContext';
import { PageHeader } from '@web/components/page-header';

const stages = [
  'Idea',
  'Scouting',
  'RFC',
  'RACI',
  'Implementation',
  'Testing',
  'Review',
  'Release',
] as const;

export function DashboardPage() {
  const { user } = useAuth();
  const ability = useAbility();
  const canCreate = ability.can('create', 'Feature');

  // Admin ops nav is System-only (RFC 0047) — no Overview Home.
  if (ability.can('manage', 'AccessPolicy')) {
    return <Navigate to="/users" replace />;
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`Welcome back${user ? `, ${user.email.split('@')[0]}` : ''}. Short writes. Clear stages.`}
        actions={
          canCreate ? (
            <Button asChild>
              <Link to="/features/new">
                New Feature
                <ArrowRight />
              </Link>
            </Button>
          ) : (
            <Button asChild variant="outline">
              <Link to="/features">Browse features</Link>
            </Button>
          )
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ClipboardList className="size-4" />
            </div>
            <CardTitle className="text-base">Features</CardTitle>
            <CardDescription>
              Ideas with problem, risk tier, and stage.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm" className="min-h-11">
              <Link to="/features">Open list</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Columns3 className="size-4" />
            </div>
            <CardTitle className="text-base">Board</CardTitle>
            <CardDescription>
              Eight stage columns — pipeline at a glance.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm" className="min-h-11">
              <Link to="/board">Open board</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <GitBranch className="size-4" />
            </div>
            <CardTitle className="text-base">Lifecycle</CardTitle>
            <CardDescription>
              Fixed process flowchart with live stage counts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm" className="min-h-11">
              <Link to="/lifecycle">Open flowchart</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Network className="size-4" />
            </div>
            <CardTitle className="text-base">Graph</CardTitle>
            <CardDescription>
              See which Features block each other.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm" className="min-h-11">
              <Link to="/graph">Open graph</Link>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <ListTodo className="size-4" />
            </div>
            <CardTitle className="text-base">Decisions Needed</CardTitle>
            <CardDescription>
              Open Decision required scouting rows across features.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline" size="sm" className="min-h-11">
              <Link to="/decisions">Open inbox</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="mb-1 flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Settings2 className="size-4" />
          </div>
          <CardTitle className="text-base">GitHub Docs Sync</CardTitle>
          <CardDescription>
            Encrypted PAT · sync Feature docs as a pull request.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline" size="sm" className="min-h-11">
            <Link to="/settings/ai">AI key</Link>
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Process pipeline</CardTitle>
          <CardDescription>
            Every feature moves through the same eight stages.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex lg:flex-wrap">
            {stages.map((stage, index) => (
              <li
                key={stage}
                className="flex items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm"
              >
                <span className="font-mono text-xs text-muted-foreground">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="font-medium">{stage}</span>
              </li>
            ))}
          </ol>
          <Button asChild variant="outline" size="sm" className="min-h-11 w-fit">
            <Link to="/lifecycle">View full flowchart</Link>
          </Button>
        </CardContent>
      </Card>
    </>
  );
}
