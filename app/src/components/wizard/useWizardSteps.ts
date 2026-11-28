import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

interface Options {
  onClose: () => void;
  // Asked before closing when something would be lost (e.g. "Discard this new client?"). Resolve false to stay.
  confirmClose?: () => Promise<boolean>;
}

// The steps of a wizard, as a history: Previous goes back through the steps actually shown, so branches and skipped
// steps need no special handling. The phone's back button does the same as Previous, and on the first step it
// closes the wizard (after confirmClose).
//
//   const wizard = useWizardSteps<Step>('type', { onClose, confirmClose });
//   wizard.step            the step showing
//   wizard.go('name')      next step     wizard.back()       previous step (also the phone's back button)
//   wizard.replace('done') swap this step (Previous then skips it)       wizard.reset(['type']) start again
//   wizard.close()         close the wizard (asks confirmClose first)
//   wizard.leave('/clients/abc')  close and open a page (no confirm: use it after saving)
//
// How the back button works: opening the wizard adds one entry to the browser history. Pressing back removes it,
// and the wizard goes back a step and adds it again. Closing removes it; leaving to a page replaces it.
export function useWizardSteps<Step extends string>(first: Step, { onClose, confirmClose }: Options) {
  const navigate = useNavigate();
  const [history, setHistory] = useState<Step[]>([first]);
  const step = history[history.length - 1];

  // The latest values, for the back-button listener (added once) and close: kept up to date after each render
  const historyRef = useRef(history);
  const optionsRef = useRef({ onClose, confirmClose });
  useEffect(() => {
    historyRef.current = history;
    optionsRef.current = { onClose, confirmClose };
  });
  const closing = useRef(false);
  const pushed = useRef(false); // Strict mode runs effects twice in development: add the entry once

  const addEntry = () => window.history.pushState({ ...window.history.state, wizard: true }, '');

  const close = async () => {
    if (closing.current) return;
    const { confirmClose: confirm, onClose: done } = optionsRef.current;
    if (confirm && !(await confirm())) return;
    closing.current = true;
    window.history.back(); // Remove the wizard's entry (the page underneath doesn't change)
    done();
  };

  useEffect(() => {
    if (!pushed.current) {
      addEntry();
      pushed.current = true;
    }
    const onBack = () => {
      if (closing.current) return;
      if (historyRef.current.length > 1) {
        setHistory((current) => current.slice(0, -1));
        addEntry();
      } else {
        addEntry(); // Stay open until the close is confirmed
        close();
      }
    };
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, []); // Added once; reads the latest values through refs

  return {
    step,
    canGoBack: history.length > 1,
    // Was this step opened from another one, e.g. editing a part from the review step?
    cameFrom: (other: Step) => history.length > 1 && history[history.length - 2] === other,
    go: (next: Step) => setHistory((current) => [...current, next]),
    // Through the browser history, so Previous and the phone's back button are the same thing
    back: () => window.history.back(),
    replace: (next: Step) => setHistory((current) => [...current.slice(0, -1), next]),
    reset: (steps: Step[]) => setHistory(steps),
    close,
    leave: (to: string) => {
      closing.current = true;
      optionsRef.current.onClose();
      navigate(to, { replace: true }); // Takes the wizard's history entry's place
    },
  };
}
