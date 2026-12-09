import { ChevronDown } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { Badge } from '@scoutbook/ui/components/badge';

type Props = {
  id: string;
  title: string;
  description: string;
  /** Highlight as the section matching the feature’s current stage. */
  current?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
};

/**
 * Categorized feature-detail block: clear heading, optional “Current” cue,
 * and a collapse control so the long lifecycle page stays scannable.
 * Children stay mounted when collapsed so panels can still load data.
 */
export function FeatureDetailSection({
  id,
  title,
  description,
  current = false,
  open,
  onOpenChange,
  children,
}: Props) {
  const panelId = useId();

  return (
    <section
      id={id}
      className="scroll-mt-32 rounded-xl border border-border/80 bg-muted/20"
      aria-labelledby={`${id}-heading`}
    >
      <div className="flex flex-col gap-3 border-b border-border/60 px-3 py-3 sm:flex-row sm:items-start sm:justify-between sm:px-4 sm:py-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id={`${id}-heading`}
              className="text-base font-semibold tracking-tight sm:text-lg"
            >
              {title}
            </h2>
            {current ? (
              <Badge variant="secondary" className="font-normal">
                Current step
              </Badge>
            ) : null}
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>
        </div>
        <button
          type="button"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground outline-hidden ring-offset-background hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring sm:min-h-9"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => onOpenChange(!open)}
        >
          {open ? 'Hide' : 'Show'}
          <ChevronDown
            aria-hidden
            className={`size-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>
      <div
        id={panelId}
        className={open ? 'grid gap-4 p-3 sm:p-4' : 'hidden'}
        aria-hidden={!open}
      >
        {children}
      </div>
    </section>
  );
}
