import type { MouseEvent, ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import { useWorkGate } from '../../hooks/useWorkGate';

// Laundry app records (James, 2026-12-06): the lists can be looked at any time, but what's inside this (opening a work
// order or batch, an add button) works only while the staff member is working. Otherwise the tap is stopped before
// the link sees it and the Timeclock popup shows. display: contents, so it doesn't change the layout (e.g. in a grid).
export function WorkOnly({ children }: { children: ReactNode }) {
  const { staffId } = useParams<{ staffId: string }>();
  const { working, ask } = useWorkGate(staffId);

  const stop = (event: MouseEvent) => {
    if (working) return;
    event.preventDefault();
    event.stopPropagation();
    void ask();
  };

  return (
    <div className="contents" onClickCapture={stop}>
      {children}
    </div>
  );
}
