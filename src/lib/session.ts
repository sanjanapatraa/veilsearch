import "server-only";

export interface SessionUser {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
}

/** The signed-in user, or null. Accounts are wired up in the auth module. */
export async function getSessionUser(): Promise<SessionUser | null> {
  return null;
}
