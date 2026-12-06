import { useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, matchPath, useLocation } from 'react-router-dom';
import type { NavLinkProps } from 'react-router-dom';
import { WorkNavLink } from './WorkNavLink';
import { ArrowLeftRight, CircleUser, Ellipsis, LogOut } from 'lucide-react';
import { messagesItem, navItems, navigation } from './navigation';
import type { NavItem } from './navigation';
import { appBarItems, appContext } from './appNavigation';
import { useAppSubjectName } from '../../hooks/useAppSubjectName';
import { authService } from '../../services/auth_service';
import { messageHooks } from '../../hooks/messageHooks';

const pinnedItems = navItems.filter((item) => item.pinned);
const homeItem = navItems.find((item) => item.href === '/') as NavItem;

// The More sheet: every link in the sidebar's groups (Work, Customers, Billing…), the bottom bar's too, so all of
// them can be found here whichever are pinned (James, 2026-12-03). The group without a title (Bubbles LIMS) is Home.
const adminGroups = navigation.map((group) => ({ title: group.title ?? 'Home', items: group.items })).filter((group) => group.items.length > 0);
// Pages that live only in More (highlights the More button)
const adminMoreItems = [...navItems.filter((item) => !item.pinned), messagesItem];

// Bottom bar column counts written out so Tailwind includes them
const BAR_COLUMNS: Record<number, string> = { 3: 'grid-cols-3', 4: 'grid-cols-4', 5: 'grid-cols-5', 6: 'grid-cols-6' };

const tabClass = (isActive: boolean) =>
  `relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
    isActive ? 'bg-brand-500/20 text-accent-300' : 'text-accent-500 hover:text-accent-100'
  }`;

const tileClass = (isActive: boolean) =>
  `relative flex flex-col items-center justify-center gap-1 rounded-lg px-1 py-2 text-center text-[11px] font-medium leading-tight transition-colors ${
    isActive ? 'bg-brand-500/30 text-accent-300' : 'text-accent-400 hover:bg-brand-500/20 hover:text-accent-100'
  }`;

function CountBubble({ count }: { count: number }) {
  if (!count) return null;
  return <span className="absolute right-1 top-1 rounded-full bg-accent-300 px-1.5 text-[10px] font-bold text-brand-900">{count}</span>;
}

// Phones: a bottom bar and a More sheet with Messages, My Profile and Sign Out in a row at the bottom.
// Admin: the bar is Home, Work Orders, Batches, Machines, More; the sheet has every link in the sidebar's groups.
// Inside the Laundry app or Client app (Feature Phase 9): the bar is Home (back to admin) and the app's links, and
// the sheet has the app's links and "Change client / staff member".
export function MobileNavigation() {
  const [moreOpen, setMoreOpen] = useState(false);
  const { pathname } = useLocation();
  const unread = messageHooks.useUnreadCount(); // A dot on More, and the count on Messages inside it
  const context = appContext(pathname);
  const subject = useAppSubjectName(context);

  // In an app the bar is Bubbles LIMS + the app's pinned links (at most 4) + More; More lists them all, in their groups
  const barItems = context ? [homeItem, ...appBarItems(context).slice(0, 4)] : pinnedItems;
  // The app's first group (no title) is headed with the app and who it's for; its Change tile goes there
  const groups = context
    ? context.groups.map((group, index) => ({ title: group.title ?? (index === 0 ? `${context.title} · ${subject}` : ''), items: group.items }))
    : adminGroups;
  const moreItems = context ? [messagesItem] : adminMoreItems;

  // Highlight "More" when the current page lives inside it
  const onMorePage =
    moreItems.some((item) => matchPath({ path: item.href, end: false }, pathname)) || Boolean(matchPath('/profile', pathname));
  const close = () => setMoreOpen(false);
  // Home and an app's dashboard are only highlighted on exactly that page (every page inside starts with them)
  const exact = (href: string) => href === '/' || href === context?.base;

  // A link; a Laundry app Work link checks the staff member is working first (WorkNavLink)
  const link = (key: string, props: NavLinkProps, needsWork = false) =>
    needsWork && context ? (
      <WorkNavLink key={key} {...props} staffId={context.id} timeclockHref={`${context.base}/timeclock`} />
    ) : (
      <NavLink key={key} {...props} />
    );

  const tile = (key: string, to: string, icon: ReactNode, label: string, extra?: ReactNode, end = false, needsWork = false) =>
    link(
      key,
      {
        to,
        end,
        onClick: close,
        className: ({ isActive }) => tileClass(isActive),
        children: (
          <>
            {icon}
            <span>{label}</span>
            {extra}
          </>
        ),
      },
      needsWork,
    );

  const soonTag = <span className="rounded bg-muted-500/30 px-1 text-[9px] font-semibold uppercase tracking-wider text-muted-300">Soon</span>;

  return (
    <>
      {moreOpen && <div className="fixed inset-0 z-20 bg-black/30 backdrop-blur-sm md:hidden" onClick={close} />}

      <div className="relative z-30 md:hidden">
        {moreOpen && (
          <div className="absolute inset-x-0 bottom-full flex max-h-[75vh] flex-col rounded-t-2xl border-t border-accent-500 bg-brand-900/95">
            {/* The groups scroll when they're taller than the sheet */}
            <div className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-2 pt-4">
              {groups.map((group) => (
                <div key={group.title}>
                  <p className="truncate px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-accent-300/70">{group.title}</p>
                  <div className="grid grid-cols-4 gap-1">
                    {group.items.map((item) =>
                      item.soon ? (
                        <div key={item.href} className={`${tileClass(false)} cursor-default opacity-50`} aria-disabled="true">
                          <item.icon className="h-5 w-5" />
                          <span>{item.name}</span>
                          {soonTag}
                        </div>
                      ) : (
                        tile(item.href, item.href, <item.icon className="h-5 w-5" />, item.name, undefined, exact(item.href), item.needsWork)
                      ),
                    )}
                    {context && group === groups[0] && tile('change', context.pickerPath, <ArrowLeftRight className="h-5 w-5" />, context.changeLabel)}
                  </div>
                </div>
              ))}
            </div>
            <div className="grid shrink-0 grid-cols-3 gap-1 border-t border-accent-500/40 px-3 py-2">
              {tile('messages', messagesItem.href, <messagesItem.icon className="h-5 w-5" />, messagesItem.name, <CountBubble count={unread} />)}
              {tile('profile', '/profile', <CircleUser className="h-5 w-5" />, 'My Profile')}
              <button onClick={authService.signOut} className={tileClass(false)}>
                <LogOut className="h-5 w-5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}

        <nav
          className={`grid ${BAR_COLUMNS[barItems.length + 1] ?? 'grid-cols-5'} border-t border-accent-500 bg-gradient-to-t from-brand-900/90 to-brand-700/90 pb-[env(safe-area-inset-bottom)]`}
        >
          {barItems.map((item) =>
            item.soon ? (
              <span key={item.href} className={`${tabClass(false)} cursor-default opacity-50`} aria-disabled="true">
                <item.icon className="h-5 w-5" />
                <span>{item.name}</span>
                <span className="absolute right-1 top-1">{soonTag}</span>
              </span>
            ) : (
              link(
                item.href,
                {
                  to: item.href,
                  end: exact(item.href),
                  onClick: close,
                  className: ({ isActive }) => tabClass(isActive),
                  children: (
                    <>
                      <item.icon className="h-5 w-5" />
                      <span>{item.name}</span>
                    </>
                  ),
                },
                item.needsWork,
              )
            ),
          )}
          <button onClick={() => setMoreOpen(!moreOpen)} className={tabClass(moreOpen || onMorePage)}>
            {unread > 0 && <span className="absolute right-[30%] top-3 h-2.5 w-2.5 rounded-full bg-accent-300" aria-label="New messages" />}
            <Ellipsis className="h-5 w-5" />
            <span>More</span>
          </button>
        </nav>
      </div>
    </>
  );
}
