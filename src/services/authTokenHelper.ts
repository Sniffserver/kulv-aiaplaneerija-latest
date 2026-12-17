import { auth } from '../lib/firebase';

/**
 * Returns a Bearer Authorization header with the current Firebase user's ID token
 * when signed in, or an empty object for offline/guest sessions.
 */
export async function getAuthHeaders(): Promise<Record<string, string>> {
  try {
    const currentUser = auth?.currentUser;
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
