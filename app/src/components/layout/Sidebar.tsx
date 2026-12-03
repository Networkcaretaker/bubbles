import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, ChevronUp, CircleUser, LogOut } from 'lucide-react';
import { messagesItem, navigation } from './navigation';
import type { NavGroup } from './navigation';
import { authService } from '../../services/auth_service';
import { useAuthStore } from '../../stores/authStore';
import { messageHooks } from '../../hooks/messageHooks';
import { appContext } from './appNavigation';
import { AppMenu } from './AppMenu';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-md px-2 py-1 text-sm font-medium text-accent-50 transition-colors hover:bg-accent-500/50 ${
    isActive ? 'bg-accent-500/50' : ''
  }`;

// Groups without a title (Bubbles LIMS) stay fixed at the top; the titled groups scroll underneath
const fixedGroups = navigation.filter((group) => !group.title);
const scrollingGroups = navigation.filter((group) => group.title);

// How many conversations have new messages, next to Messages
function UnreadCount() {
  const count = messageHooks.useUnreadCount();
  if (!count) return null;
  return (
    <span className="rounded-full bg-accent-300 px-1.5 text-xs font-bold text-brand-900" aria-label={`${count} with new messages`}>
      {count}
    </span>
  );
}

function NavGroups({ groups }: { groups: NavGroup[] }) {
  return (
    <>
      {groups.map((group, index) => (
        <div key={group.title ?? index} className="space-y-0">
          {group.title && <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-accent-300/70">{group.title}</p>}
          {group.items.map((item) => (
            <NavLink key={item.href + item.name} to={item.href} end={item.href === '/'} className={linkClass}>
              <item.icon className="h-4 w-4" />
              <span className="flex-1">{item.name}</span>
              {item.count === 'unreadMessages' && <UnreadCount />}
            </NavLink>
          ))}
        </div>
      ))}
    </>
  );
}

// A soft fade at the top or bottom edge with an arrow, shown only when there's more menu that way. Clicking it
// scrolls; the mouse wheel and touch still scroll as normal.
function ScrollHint({ direction, onClick }: { direction: 'up' | 'down'; onClick: () => void }) {
  const Icon = direction === 'up' ? ChevronUp : ChevronDown;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={direction === 'up' ? 'Scroll the menu up' : 'Scroll the menu down'}
      className={`absolute inset-x-0 z-10 flex h-8 items-center justify-center text-accent-200 transition-colors hover:text-white ${
        direction === 'up' ? 'top-0 bg-gradient-to-b from-brand-700 to-transparent' : 'bottom-0 bg-gradient-to-t from-brand-900 to-transparent'
      }`}
    >
      <Icon className="h-4 w-4" />
    </button>
  );
}

export function Sidebar() {
  const email = useAuthStore((state) => state.user?.email);
  const name = useAuthStore((state) => state.displayName);
  const scrollRef = useRef<HTMLElement>(null);
  // Inside the Laundry app or Client app the menu shows the app's links instead of the admin groups
  const context = appContext(useLocation().pathname);
  const [more, setMore] = useState({ up: false, down: false });

  // Is there more menu above or below what's showing?
  const update = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setMore({ up: el.scrollTop > 2, down: el.scrollTop + el.clientHeight < el.scrollHeight - 2 });
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update); // Window resized, or the menu changed size
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [update]);

  const scrollBy = (amount: number) => scrollRef.current?.scrollBy({ top: amount, behavior: 'smooth' });

  return (
    <div className="flex h-full w-full flex-col border-r border-accent-500 bg-gradient-to-t from-brand-900/80 to-brand-500/90 p-4">
      {/* Fixed: home */}
      {fixedGroups.length > 0 && (
        <div className="mb-3 border-b border-accent-500/40 pb-3">
          <NavGroups groups={fixedGroups} />
        </div>
      )}

      {/* The rest of the menu scrolls, with no scrollbar; arrows show when there's more */}
      <div className="relative min-h-0 flex-1">
        {more.up && <ScrollHint direction="up" onClick={() => scrollBy(-160)} />}
        <nav ref={scrollRef} className="no-scrollbar h-full space-y-4 overflow-y-auto">
          {context ? <AppMenu context={context} /> : <NavGroups groups={scrollingGroups} />}
        </nav>
        {more.down && <ScrollHint direction="down" onClick={() => scrollBy(160)} />}
      </div>

      <div className="mt-4 space-y-1 border-t border-accent-500/40 pt-4">
        <NavLink to="/profile" className={linkClass} title={email ? `My profile (${email})` : 'My profile'}>
          <CircleUser className="h-5 w-5 shrink-0" />
          <span className="truncate">{name || email || 'My Profile'}</span>
        </NavLink>
        <NavLink to={messagesItem.href} className={linkClass}>
          <messagesItem.icon className="h-5 w-5 shrink-0" />
          <span className="flex-1">{messagesItem.name}</span>
          <UnreadCount />
        </NavLink>
        <button onClick={authService.signOut} className={`${linkClass({ isActive: false })} w-full`}>
          <LogOut className="h-5 w-5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}
