import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { MobileNavigation } from './MobileNavigation';
import { UpdateBanner } from './UpdateBanner';
import { useLoginNameSync } from '../../hooks/useLoginNameSync';
import { messageHooks } from '../../hooks/messageHooks';

// The shell owns the screen height. Pages fill <main> and scroll inside it.
// Desktop: sidebar on the left. Mobile: bottom navigation.
export function AppShell() {
  useLoginNameSync(); // The sidebar shows the login's name
  messageHooks.useLiveConversations(); // Messages and the unread count stay up to date on every page

  // While the shell shows, the page itself can't scroll (see .shell-locked in index.css), so on a phone the end of a
  // list's scroll can't carry on and move the header and bottom navigation
  // The lock stops scrolling by hand, but the browser can still scroll the page itself (e.g. bringing a focused field
  // into view, or when a form gets shorter), which moved the whole shell up and left it cut in half (James, 2026-11-24,
  // Full → Simplified invoice). So any page scroll is put straight back, and the shell is pinned to the screen.
  useEffect(() => {
    document.documentElement.classList.add('shell-locked');
    const resetPageScroll = () => {
      if (window.scrollX || window.scrollY) window.scrollTo(0, 0);
    };
    window.addEventListener('scroll', resetPageScroll);
    resetPageScroll();
    return () => {
      window.removeEventListener('scroll', resetPageScroll);
      document.documentElement.classList.remove('shell-locked');
    };
  }, []);

  return (
    // Not pinned when printing, so a printed invoice is placed on the page as before
    <div className="fixed inset-0 flex print:static">
      <aside className="hidden md:flex md:w-64 md:shrink-0">
        <Sidebar />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <UpdateBanner />
        <main className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
        <MobileNavigation />
      </div>
    </div>
  );
}
