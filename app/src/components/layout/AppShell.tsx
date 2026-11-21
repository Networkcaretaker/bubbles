import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { MobileNavigation } from './MobileNavigation';
import { UpdateBanner } from './UpdateBanner';
import { useLoginNameSync } from '../../hooks/useLoginNameSync';

// The shell owns the screen height. Pages fill <main> and scroll inside it.
// Desktop: sidebar on the left. Mobile: bottom navigation.
export function AppShell() {
  useLoginNameSync(); // The sidebar shows the login's name

  // While the shell shows, the page itself can't scroll (see .shell-locked in index.css), so on a phone the end of a
  // list's scroll can't carry on and move the header and bottom navigation
  useEffect(() => {
    document.documentElement.classList.add('shell-locked');
    return () => document.documentElement.classList.remove('shell-locked');
  }, []);

  return (
    <div className="flex h-dvh">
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
