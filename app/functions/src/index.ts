// Cloud Functions for Bubbles LIMS.
// User records and logins are only changed here, using admin rights,
// after checking the person asking is allowed to.

import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/options';
import { HttpsError, onCall } from 'firebase-functions/https';
import type { CallableRequest } from 'firebase-functions/https';
import { logger } from 'firebase-functions';
import { getDefaultPermissions, isRole, isTopRole } from './permissions.js';
import type { RolePermissions, UserRole } from './permissions.js';

initializeApp();
setGlobalOptions({ region: 'europe-west1', maxInstances: 5 });

const db = getFirestore();
const auth = getAuth();

// How a user's name is shown everywhere: their full name, or just their first name
const NAME_DISPLAYS = ['full', 'first'] as const;
type NameDisplay = (typeof NAME_DISPLAYS)[number];
const isNameDisplay = (value: unknown): value is NameDisplay => typeof value === 'string' && (NAME_DISPLAYS as readonly string[]).includes(value);

// Active or Disabled (James, 2026-11-23). Doesn't block anything yet: groundwork for stopping someone's access
// without deleting them. Missing = active. Keep in step with UserStatus in app/src/types/user_interface.ts
const USER_STATUSES = ['active', 'disabled'] as const;
type UserStatus = (typeof USER_STATUSES)[number];
const isUserStatus = (value: unknown): value is UserStatus => typeof value === 'string' && (USER_STATUSES as readonly string[]).includes(value);

// The `name` saved on the record and the login: "James Price", or "James" when they show their first name only.
// Keep in step with displayNameFrom() in app/src/functions/user_functions.ts
const displayNameFrom = (first: string, last: string, display: NameDisplay) =>
  display === 'first' || !last ? first : `${first} ${last}`;

interface UserDoc {
  name: string;
  nameFirst?: string;
  nameLast?: string;
  nameDisplay?: NameDisplay;
  email: string;
  phone?: string;
  whatsapp?: boolean; // The phone number has WhatsApp
  status?: UserStatus;
  role: UserRole;
  permissions?: RolePermissions;
}

const invalid = (message: string) => new HttpsError('invalid-argument', message);
const authCode = (error: unknown) => (error as { code?: string })?.code;

const cleanText = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const cleanEmail = (value: unknown) => cleanText(value).toLowerCase();
const isEmail = (value: string) => /^\S+@\S+\.\S+$/.test(value);

// Checks the caller is signed in and has a user record
async function getCaller(request: CallableRequest) {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Please sign in first.');

  const caller = (await db.doc(`users/${uid}`).get()).data() as UserDoc | undefined;
  if (!caller) throw new HttpsError('permission-denied', "Your account doesn't have a user record.");
  if (caller.role === 'client') throw new HttpsError('permission-denied', 'Client logins can’t manage users.');

  return { ...caller, uid, permissions: caller.permissions ?? getDefaultPermissions(caller.role) };
}

// Same, and also checks they have the given permission
async function requireCaller(request: CallableRequest, permission: keyof RolePermissions) {
  const caller = await getCaller(request);
  if (!caller.permissions[permission]) {
    throw new HttpsError('permission-denied', "You don't have permission to do this.");
  }
  return caller;
}

function loginError(error: unknown, action: string): HttpsError {
  switch (authCode(error)) {
    case 'auth/email-already-exists':
      return new HttpsError('already-exists', 'Another login already uses this email.');
    case 'auth/invalid-email':
      return invalid('Enter a valid email address.');
    case 'auth/invalid-password':
      return invalid('Use at least 6 characters for the password.');
  }
  logger.error(`${action} failed`, error);
  return new HttpsError('internal', `Couldn't ${action}. Please try again.`);
}

// ---------- Add a user ----------

interface CreateUserData {
  nameFirst: string;
  nameLast?: string;
  nameDisplay?: NameDisplay;
  name?: string; // Older versions of the app send the whole name here
  email: string;
  phone?: string;
  whatsapp?: boolean;
  role: UserRole;
  password: string;
}

export const createUser = onCall<CreateUserData>(async (request) => {
  const caller = await requireCaller(request, 'canCreateUsers');
  // Older versions of the app send just `name`: it becomes the first name
  const nameFirst = cleanText(request.data?.nameFirst) || cleanText(request.data?.name);
  const nameLast = cleanText(request.data?.nameLast);
  const nameDisplay: NameDisplay = isNameDisplay(request.data?.nameDisplay) ? request.data.nameDisplay : 'full';
  const name = displayNameFrom(nameFirst, nameLast, nameDisplay);
  const email = cleanEmail(request.data?.email);
  const phone = cleanText(request.data?.phone);
  const whatsapp = Boolean(phone) && request.data?.whatsapp === true;
  const role = request.data?.role;
  const password = request.data?.password;

  if (!nameFirst) throw invalid('Enter a first name.');
  if (!isEmail(email)) throw invalid('Enter a valid email address.');
  if (typeof password !== 'string' || password.length < 6) throw invalid('Use at least 6 characters for the password.');
  if (!isRole(role)) throw invalid('Choose a role.');
  if (isTopRole(role) && !isTopRole(caller.role)) {
    throw new HttpsError('permission-denied', 'Only an owner or developer can add an owner or developer.');
  }

  let uid: string;
  try {
    uid = (await auth.createUser({ email, password, displayName: name })).uid;
  } catch (error) {
    throw loginError(error, 'create the login');
  }

  const now = new Date().toISOString();
  const record = {
    id: uid,
    uid,
    name,
    nameFirst,
    nameLast,
    nameDisplay,
    email,
    phone,
    whatsapp,
    status: 'active',
    role,
    staffId: null, // For the future staff records (hours, wages…)
    contactId: null, // For the future client app: the contact this login belongs to (and through it, the client)
    permissions: getDefaultPermissions(role),
    timestamp: { createdAt: now, updatedAt: now },
  };

  try {
    await auth.setCustomUserClaims(uid, { role });
    await db.doc(`users/${uid}`).set(record);
  } catch (error) {
    // Don't leave a login without a user record behind
    await auth.deleteUser(uid).catch(() => undefined);
    logger.error('Saving new user failed', error);
    throw new HttpsError('internal', "Couldn't save the new user, so nothing was created. Please try again.");
  }

  logger.info(`User ${uid} (${role}) created by ${caller.uid}`);
  return record;
});

// ---------- Edit a user ----------

interface UpdateUserData {
  id: string;
  changes: {
    nameFirst?: string;
    nameLast?: string;
    nameDisplay?: NameDisplay;
    name?: string; // Older versions of the app: the whole name, saved as the first name
    email?: string;
    phone?: string;
    whatsapp?: boolean;
    status?: UserStatus; // Needs user-edit permission; never your own
    role?: UserRole;
  };
}

// People who can edit users can change name, phone and role (within the owner rules).
// Everyone else can change only their own name and phone. Email never changes.
export const updateUser = onCall<UpdateUserData>(async (request) => {
  const caller = await getCaller(request);
  const id = cleanText(request.data?.id);
  // Only the fields being changed: a field left out can arrive as null, which means "not changing", not "clear it"
  const changes = Object.fromEntries(
    Object.entries(request.data?.changes ?? {}).filter(([, value]) => value !== undefined && value !== null),
  ) as UpdateUserData['changes'];
  if (!id) throw invalid('No user given.');

  const ref = db.doc(`users/${id}`);
  const target = (await ref.get()).data() as UserDoc | undefined;
  if (!target) throw new HttpsError('not-found', "This user doesn't exist. They may have been deleted.");

  if (!caller.permissions.canEditUsers) {
    const ownBasicDetails =
      id === caller.uid && (changes.role === undefined || changes.role === target.role) && changes.status === undefined;
    if (!ownBasicDetails) {
      throw new HttpsError('permission-denied', "You don't have permission to do this.");
    }
  }

  // Only owners and developers can change an owner's or developer's details. Otherwise a manager could
  // change their email, reset the password and take over their login.
  if (isTopRole(target.role) && !isTopRole(caller.role) && id !== caller.uid) {
    throw new HttpsError('permission-denied', "Only an owner or developer can change an owner's or developer's details.");
  }

  const update: Record<string, unknown> = {};
  const loginUpdate: { displayName?: string } = {};

  // Any part of the name: the shown `name` (record and login) is worked out again from all three
  const legacyName = changes.nameFirst === undefined && changes.name !== undefined ? cleanText(changes.name) : undefined;
  if (changes.nameFirst !== undefined || changes.nameLast !== undefined || changes.nameDisplay !== undefined || legacyName !== undefined) {
    const nameFirst = legacyName ?? (changes.nameFirst !== undefined ? cleanText(changes.nameFirst) : (target.nameFirst ?? target.name));
    const nameLast = legacyName !== undefined ? '' : changes.nameLast !== undefined ? cleanText(changes.nameLast) : (target.nameLast ?? '');
    const nameDisplay = isNameDisplay(changes.nameDisplay) ? changes.nameDisplay : (target.nameDisplay ?? 'full');
    if (!nameFirst) throw invalid('Enter a first name.');
    const name = displayNameFrom(nameFirst, nameLast, nameDisplay);
    Object.assign(update, { nameFirst, nameLast, nameDisplay, name });
    if (name !== target.name) loginUpdate.displayName = name;
  }
  if (changes.phone !== undefined) {
    update.phone = cleanText(changes.phone);
  }
  // WhatsApp goes with the phone number: no number, no WhatsApp
  if (changes.whatsapp !== undefined || update.phone === '') {
    const phone = (update.phone as string | undefined) ?? target.phone ?? '';
    update.whatsapp = Boolean(phone) && (changes.whatsapp ?? target.whatsapp ?? false) === true;
  }
  if (changes.status !== undefined && changes.status !== (target.status ?? 'active')) {
    if (!isUserStatus(changes.status)) throw invalid('Choose Active or Disabled.');
    if (id === caller.uid) throw new HttpsError('failed-precondition', "You can't change your own status.");
    update.status = changes.status;
  }
  // Email is the login, so it's fixed once the user is created
  if (changes.email !== undefined && cleanEmail(changes.email) !== target.email) {
    throw new HttpsError('failed-precondition', "Email can't be changed after a user is created.");
  }
  if (changes.role !== undefined && changes.role !== target.role) {
    if (!isRole(changes.role)) throw invalid('Choose a role.');
    if (id === caller.uid) throw new HttpsError('failed-precondition', "You can't change your own role.");
    if ((isTopRole(changes.role) || isTopRole(target.role)) && !isTopRole(caller.role)) {
      throw new HttpsError('permission-denied', 'Only an owner or developer can change who is an owner or developer.');
    }
    update.role = changes.role;
    update.permissions = getDefaultPermissions(changes.role);
  }

  try {
    if (Object.keys(loginUpdate).length > 0) await auth.updateUser(id, loginUpdate);
    if (update.role) await auth.setCustomUserClaims(id, { role: update.role });
  } catch (error) {
    throw loginError(error, 'update the login');
  }

  update['timestamp.updatedAt'] = new Date().toISOString();
  await ref.update(update);

  logger.info(`User ${id} updated by ${caller.uid}`, { fields: Object.keys(update) });
  return (await ref.get()).data();
});

// ---------- Set another user's password ----------

// Until "forgot password" exists: someone who can edit users sets a new password for another person and tells
// them it. Only an owner or developer can do this for an owner or developer (otherwise it's a login takeover). People change their own
// password on My Profile instead, which checks their current one. The person is signed out everywhere afterwards.
export const setUserPassword = onCall<{ id: string; password: string }>(async (request) => {
  const caller = await requireCaller(request, 'canEditUsers');
  const id = cleanText(request.data?.id);
  const password = request.data?.password;
  if (!id) throw invalid('No user given.');
  if (id === caller.uid) {
    throw new HttpsError('failed-precondition', 'Change your own password in the Password section of My Profile.');
  }
  if (typeof password !== 'string' || password.length < 6) throw invalid('Use at least 6 characters for the password.');

  const target = (await db.doc(`users/${id}`).get()).data() as UserDoc | undefined;
  if (!target) throw new HttpsError('not-found', "This user doesn't exist. They may have been deleted.");
  if (isTopRole(target.role) && !isTopRole(caller.role)) {
    throw new HttpsError('permission-denied', "Only an owner or developer can change an owner's or developer's password.");
  }

  try {
    await auth.updateUser(id, { password });
    await auth.revokeRefreshTokens(id);
  } catch (error) {
    throw loginError(error, 'change the password');
  }

  logger.info(`Password for user ${id} set by ${caller.uid}`);
  return { id };
});

// ---------- Delete a user ----------

export const deleteUser = onCall<{ id: string }>(async (request) => {
  const caller = await requireCaller(request, 'canDeleteUsers');
  const id = cleanText(request.data?.id);
  if (!id) throw invalid('No user given.');
  if (id === caller.uid) throw new HttpsError('failed-precondition', "You can't delete your own account.");

  const target = (await db.doc(`users/${id}`).get()).data() as UserDoc | undefined;
  if (isTopRole(target?.role) && !isTopRole(caller.role)) {
    throw new HttpsError('permission-denied', 'Only an owner or developer can delete an owner or developer.');
  }

  try {
    await auth.deleteUser(id);
  } catch (error) {
    // Already gone is fine, carry on and remove the record
    if (authCode(error) !== 'auth/user-not-found') throw loginError(error, 'delete the login');
  }
  await db.doc(`users/${id}`).delete();

  logger.info(`User ${id} deleted by ${caller.uid}`);
  return { id };
});

// Auto Run on washers: checked every minute (James, 2026-12-08)
export { autoRunWashers } from './autoRun.js';
