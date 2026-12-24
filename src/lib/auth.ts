import "server-only";
import NextAuth, { type NextAuthConfig } from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { env, features } from "@/lib/env";
import { getDb, schema } from "@/lib/db";

/**
 * Auth.js (NextAuth v5) with GitHub and Google OAuth and database sessions.
 * Configured lazily so the app builds and runs without accounts configured;
 * all account features simply stay hidden until the env vars are set.
 */
export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const e = env();
  const db = getDb();
  const providers: NextAuthConfig["providers"] = [];
  if (e.AUTH_GITHUB_ID && e.AUTH_GITHUB_SECRET) providers.push(GitHub({ clientId: e.AUTH_GITHUB_ID, clientSecret: e.AUTH_GITHUB_SECRET }));
  if (e.AUTH_GOOGLE_ID && e.AUTH_GOOGLE_SECRET) providers.push(Google({ clientId: e.AUTH_GOOGLE_ID, clientSecret: e.AUTH_GOOGLE_SECRET }));

  return {
    secret: e.AUTH_SECRET,
    trustHost: true,
    adapter: db
      ? DrizzleAdapter(db, {
          usersTable: schema.users,
          accountsTable: schema.accounts,
          sessionsTable: schema.sessions,
          verificationTokensTable: schema.verificationTokens,
        })
      : undefined,
    session: { strategy: db ? "database" : "jwt", maxAge: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    providers,
    pages: { signIn: "/signin", error: "/signin" },
    callbacks: {
      session({ session, user }) {
        if (user?.id) session.user.id = user.id;
        return session;
      },
    },
    // Never log tokens or profile data.
    logger: {
      error(error) {
        console.error(`[auth] ${error.name}`);
      },
      warn() {},
      debug() {},
    },
  } satisfies NextAuthConfig;
});

export function accountsEnabled(): boolean {
  return features().accounts;
}
