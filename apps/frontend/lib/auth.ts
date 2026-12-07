import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { serverFetch, type SafeUser } from "./api";

/**
 * Server-side auth helper.
 * Call from any Server Component or layout to get the current user.
 * Redirects to /login when the session cookie is absent or invalid.
 */
export async function requireAuth(): Promise<{ user: SafeUser; cookie: string }> {
  const cookieStore = await cookies();
  const cookie = cookieStore.toString();

  if (!cookie) redirect("/login");

  try {
    const { user } = await serverFetch<{ user: SafeUser }>("/auth/me", cookie);
    return { user, cookie };
  } catch {
    redirect("/login");
  }
}

/**
 * Like requireAuth but also checks the role.
 * Redirects to the correct dashboard if the role doesn't match.
 */
export async function requireRole(
  role: "BRAND" | "INFLUENCER",
): Promise<{ user: SafeUser; cookie: string }> {
  const { user, cookie } = await requireAuth();
  if (user.role !== role) {
    redirect(user.role === "INFLUENCER" ? "/influencer" : "/dashboard");
  }
  return { user, cookie };
}

/**
 * Returns the current user without redirecting — useful for pages
 * accessible to both roles (e.g. settings, invitation accept).
 * Returns null if not authenticated.
 */
export async function getUser(): Promise<SafeUser | null> {
  const cookieStore = await cookies();
  const cookie = cookieStore.toString();
  if (!cookie) return null;
  try {
    const { user } = await serverFetch<{ user: SafeUser }>("/auth/me", cookie);
    return user;
  } catch {
    return null;
  }
}
