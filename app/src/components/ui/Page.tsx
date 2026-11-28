import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { PageHeader } from './PageHeader';

interface PageProps {
  title: string;
  icon?: LucideIcon;
  subtitle?: ReactNode; // A smaller second line under the title, e.g. a FilterSummary
  actions?: ReactNode;
  children: ReactNode;
}

// Fixed header with scrolling content underneath. Fills the space the AppShell gives it.
export function Page({ title, icon, subtitle, actions, children }: PageProps) {
  return (
    <div className="flex h-full flex-col">
      <PageHeader title={title} icon={icon} subtitle={subtitle} actions={actions} />
      <div className="no-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto p-3">{children}</div>
    </div>
  );
}
