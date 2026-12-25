/**
 * Lightweight Firebase auth token bridge.
 * Avoids statically importing the Firebase SDK into public billing/landing bundles;
 * `src/lib/firebase.ts` registers the live auth user getter once Firebase initializes.
 */

export interface AuthTokenUser {
  getIdToken?: () => Promise<string>;
}

type AuthUserGetter = () => AuthTokenUser | null | undefined;

let registeredAuthUserGetter: AuthUserGetter | null = null;

export function registerAuthUserGetter(getter: AuthUserGetter | null): void {
  registeredAuthUserGetter = getter;
}

/**
 * Returns a Bearer Authorization header with the current Firebase user's ID token
 * when signed in, or an empty object for offline/guest sessions.
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  try {
    const currentUser = registeredAuthUserGetter?.();
    if (!currentUser || typeof currentUser.getIdToken !== 'function') {
      return {};
    }
    const token = await currentUser.getIdToken();
    if (typeof token === 'string' && token.length > 0) {
      return { Authorization: `Bearer ${token}` };
    }
    return {};
  } catch {
    return {};
  }
}
