import { useEffect } from 'react';
import { updateProfile } from 'firebase/auth';
import { auth } from '../services/firebase/config';
import { useAuthStore } from '../stores/authStore';
import { useCurrentUser } from './userHooks';

// Keeps the login's display name the same as the user record's name. The Cloud Functions already set it when a
// user is added or renamed; this catches logins made before that, and refreshes this device's copy straight after
// a rename (the signed-in login only reloads its details at the next sign-in otherwise).
export function useLoginNameSync() {
  const { data: me } = useCurrentUser();
  const setDisplayName = useAuthStore((state) => state.setDisplayName);
  const name = me?.name?.trim();

  useEffect(() => {
    const login = auth.currentUser;
    if (!name || !login || login.uid !== me?.id) return;
    if (login.displayName === name) {
      setDisplayName(name);
      return;
    }
    updateProfile(login, { displayName: name })
      .then(() => setDisplayName(name))
      .catch((error) => console.warn("Couldn't update the login's display name:", error));
  }, [name, me?.id, setDisplayName]);
}
