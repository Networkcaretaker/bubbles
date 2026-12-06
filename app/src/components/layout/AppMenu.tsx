import { Link, NavLink } from 'react-router-dom';
import { useAppSubjectName } from '../../hooks/useAppSubjectName';
import type { AppContext } from './appNavigation';
import type { NavItem } from './navigation';
import { WorkNavLink } from './WorkNavLink';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-md px-2 py-1 text-sm font-medium text-accent-50 transition-colors hover:bg-accent-500/50 ${
    isActive ? 'bg-accent-500/50' : ''
  }`;

// The sidebar inside an app: "Client app", who it's for, Change, then the app's links in their groups (Work, Admin…)
export function AppMenu({ context }: { context: AppContext }) {
  const name = useAppSubjectName(context);
  return (
    <div className="space-y-4">
      <div className="px-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent-300/70">{context.title}</p>
        <p className="truncate text-sm font-bold text-white">{name}</p>
        <Link to={context.pickerPath} className="text-xs text-accent-300 underline-offset-2 hover:text-white hover:underline">
          {context.changeLabel}
        </Link>
      </div>
      {context.groups.map((group, index) => (
        <div key={group.title ?? index} className="space-y-1">
          {group.title && <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-accent-300/70">{group.title}</p>}
          {group.items.map((item) => (
            <AppMenuLink key={item.href} item={item} end={item.href === context.base} context={context} />
          ))}
        </div>
      ))}
    </div>
  );
}

function AppMenuLink({ item, end, context }: { item: NavItem; end: boolean; context: AppContext }) {
  if (item.soon) {
    return (
      <span className="flex cursor-default items-center gap-3 rounded-md px-2 py-1 text-sm font-medium text-accent-50/40" aria-disabled="true">
        <item.icon className="h-4 w-4" />
        <span className="flex-1">{item.name}</span>
        <span className="rounded bg-muted-500/30 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-300">Soon</span>
      </span>
    );
  }
  const content = (
    <>
      <item.icon className="h-4 w-4" />
      <span>{item.name}</span>
    </>
  );
  if (item.needsWork) {
    return (
      <WorkNavLink to={item.href} end={end} className={linkClass} staffId={context.id} timeclockHref={`${context.base}/timeclock`}>
        {content}
      </WorkNavLink>
    );
  }
  return (
    <NavLink to={item.href} end={end} className={linkClass}>
      {content}
    </NavLink>
  );
}
