import { EmailAuthProvider, reauthenticateWithCredential, signOut as firebaseSignOut, updatePassword } from 'firebase/auth';
import { FirebaseError } from 'firebase/app';
import { auth } from './firebase/config';

export const MIN_PASSWORD_LENGTH = 6; // Firebase's own minimum, also checked by the createUser Cloud Function

// Plain-word messages for the errors a password change can give
function passwordError(error: unknown): Error {
  const code = error instanceof FirebaseError ? error.code : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return new Error('Your current password is wrong.');
    case 'auth/weak-password':
      return new Error(`Use at least ${MIN_PASSWORD_LENGTH} characters for the new password.`);
    case 'auth/too-many-requests':
      return new Error('Too many tries. Wait a few minutes and try again.');
    case 'auth/network-request-failed':
      return new Error('No connection. Check your internet and try again.');
    default:
      console.error('Password change failed:', error);
      return new Error("Your password couldn't be changed. Please try again.");
  }
}

export const authService = {
  signOut(): Promise<void> {
    return firebaseSignOut(auth);
  },

  // The signed-in person changes their own password. Firebase only allows this straight after signing in, so the
  // current password is checked first (which also stops someone using a phone left signed in).
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const login = auth.currentUser;
    if (!login?.email) throw new Error("You're not signed in.");
    try {
      await reauthenticateWithCredential(login, EmailAuthProvider.credential(login.email, currentPassword));
      await updatePassword(login, newPassword);
    } catch (error) {
      throw passwordError(error);
    }
  },
};
