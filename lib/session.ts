import { auth } from "./auth";
import { headers } from "next/headers";

/**
 * Retrieves the current user's session from Better Auth.
 * Returns the authenticated user or null if no session exists.
 */
export async function getSessionUser() {
  const databaseUrl = process.env.DATABASE_URL;

  // If database URL is not configured, cannot authenticate
  if (!databaseUrl) {
    console.warn("DATABASE_URL not set — cannot authenticate users.");
    return null;
  }

  try {
    const sessionResponse = await auth.api.getSession({
      headers: await headers(),
    });

    if (sessionResponse && sessionResponse.user) {
      return {
        id: sessionResponse.user.id,
        email: sessionResponse.user.email,
        name: sessionResponse.user.name,
        image: sessionResponse.user.image || null,
        isMock: false,
      };
    }
  } catch (error) {
    console.error("Error fetching session:", error);
  }

  return null;
}
