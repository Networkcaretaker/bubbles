import { useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, matchPath, useLocation } from 'react-router-dom';
import { CircleUser, Ellipsis, LogOut } from 'lucide-react';
import { messagesItem, navItems, navigation } from './navigation';
import { authService } from '../../services/auth_service';
import { messageHooks } from '../../hooks/messageHooks';

const pinnedItems = navItems.filter((item) => item.pinned);

// The More sheet: every link in the sidebar's groups (Work, Customers, Billing…), the bottom bar's too, so all of
// them can be found here whichever are pinned (James, 2026-12-03). The group without a title (Bubbles LIMS) is Home.
const moreGroups = navigation.map((group) => ({ title: group.title ?? 'Home', items: group.items })).filter((group) => group.items.length > 0);
// Pages that live only in More (highlights the More button)
const moreItems = [...navItems.filter((item) => !item.pinned), messagesItem];

const tabClass = (isActive: boolean) =>
  `flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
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

// Phones: a bottom bar (Home, Work Orders, Batches, Machines, More). More opens a sheet with everything else in the
// sidebar's groups, and Messages, My Profile and Sign Out in a row at the bottom.
export function MobileNavigation() {
  const [moreOpen, setMoreOpen] = useState(false);
  const { pathname } = useLocation();
  const unread = messageHooks.useUnreadCount(); // A dot on More, and the count on Messages inside it

  // Highlight "More" when the current page lives inside it
  const onMorePage =
    moreItems.some((item) => matchPath({ path: item.href, end: false }, pathname)) || Boolean(matchPath('/profile', pathname));
  const close = () => setMoreOpen(false);

  // `end`: only highlighted on exactly that page (Home, which every path starts with)
  const tile = (key: string, to: string, icon: ReactNode, label: string, extra?: ReactNode, end = false) => (
    <NavLink key={key} to={to} end={end} onClick={close} className={({ isActive }) => tileClass(isActive)}>
      {icon}
      <span>{label}</span>
      {extra}
    </NavLink>
  );

  return (
    <>
      {moreOpen && <div className="fixed inset-0 z-20 bg-black/30 backdrop-blur-sm md:hidden" onClick={close} />}

      <div className="relative z-30 md:hidden">
        {moreOpen && (
          <div className="absolute inset-x-0 bottom-full flex max-h-[75vh] flex-col rounded-t-2xl border-t border-accent-500 bg-brand-900/95">
            {/* The groups scroll when they're taller than the sheet */}
            <div className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-2 pt-4">
              {moreGroups.map((group) => (
                <div key={group.title}>
                  <p className="px-1 pb-1 text-[11px] font-semibold uppercase tracking-wider text-accent-300/70">{group.title}</p>
                  <div className="grid grid-cols-4 gap-1">
                    {group.items.map((item) => tile(item.href, item.href, <item.icon className="h-5 w-5" />, item.name, undefined, item.href === '/'))}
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

        <nav className="grid grid-cols-5 border-t border-accent-500 bg-gradient-to-t from-brand-900/90 to-brand-700/90 pb-[env(safe-area-inset-bottom)]">
          {pinnedItems.map((item) => (
            <NavLink key={item.href} to={item.href} end={item.href === '/'} onClick={close} className={({ isActive }) => tabClass(isActive)}>
              <item.icon className="h-5 w-5" />
              <span>{item.name}</span>
            </NavLink>
          ))}
          <button onClick={() => setMoreOpen(!moreOpen)} className={`relative ${tabClass(moreOpen || onMorePage)}`}>
            {unread > 0 && <span className="absolute right-[30%] top-3 h-2.5 w-2.5 rounded-full bg-accent-300" aria-label="New messages" />}
            <Ellipsis className="h-5 w-5" />
            <span>More</span>
          </button>
        </nav>
      </div>
    </>
  );
}
