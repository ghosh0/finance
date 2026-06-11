import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./db";
import * as schema from "./schema";

// Configure database adapter. If db is not yet connected (e.g. no DATABASE_URL in env),
// we fall back to a mock adapter configuration to prevent runtime crashes on startup.
const databaseAdapter = db
  ? drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: schema.user,
        session: schema.session,
        account: schema.account,
        verification: schema.verification,
      },
    })
  : {
      // Mock db configuration when DATABASE_URL is not set yet
      db: {} as any,
    };

export const auth = betterAuth({
  database: databaseAdapter,
  emailAndPassword: {
    enabled: true,
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID || "mock-google-client-id",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "mock-google-client-secret",
    },
  },
});
