import bcrypt from "bcryptjs";
import type { NextAuthOptions, Session } from "next-auth";
import { getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { redirect } from "next/navigation";
import { openDB } from "./db";
import type { StaffRole } from "./types";

interface UserRow {
  id: number;
  username: string;
  password_hash: string;
  display_name: string;
  role: StaffRole;
}

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    CredentialsProvider({
      name: "Staff Account",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const username = credentials?.username?.trim().toLowerCase() ?? "";
        const password = credentials?.password ?? "";
        if (!username || !password) return null;

        const db = await openDB();
        try {
          const row = await db.get<UserRow>(
            "SELECT id, username, password_hash, display_name, role FROM users WHERE lower(username) = ?",
            [username],
          );
          if (!row) return null;

          const passwordMatches = await bcrypt.compare(password, row.password_hash);
          if (!passwordMatches) return null;

          return {
            id: String(row.id),
            username: row.username,
            name: row.display_name,
            role: row.role,
          };
        } finally {
          await db.close();
        }
      },
    }),
  ],
  callbacks: {
    // Carry custom fields (role, username, id) into the JWT token...
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.username = user.username;
        token.role = user.role;
      }
      return token;
    },
    // ...and expose them on the session object read by server components & actions.
    async session({ session, token }) {
      session.user = {
        id: token.id,
        username: token.username,
        name: token.name ?? token.username,
        role: token.role,
      };
      return session;
    },
  },
};

export function getSession(): Promise<Session | null> {
  return getServerSession(authOptions);
}

/**
 * Guard for server components / layouts.
 * Redirects unauthenticated visitors to /login and wrong-role users to /unauthorized.
 */
export async function requireRole(role: StaffRole, callbackPath: string): Promise<Session["user"]> {
  const session = await getSession();
  if (!session?.user) {
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackPath)}`);
  }
  if (session.user.role !== role) {
    redirect("/unauthorized");
  }
  return session.user;
}

/**
 * Guard for server actions. Returns the signed-in user if authorized, or null otherwise.
 * Every staff server action calls this so actions cannot be invoked directly without auth.
 */
export async function getAuthorizedUser(role: StaffRole): Promise<Session["user"] | null> {
  const session = await getSession();
  if (!session?.user || session.user.role !== role) return null;
  return session.user;
}
