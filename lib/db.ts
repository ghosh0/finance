import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;

// Export drizzle client. If DATABASE_URL is not set, we'll return null or handle gracefully.
// The Server Actions and APIs will fall back to mock data when this db client is not connected.
export const sql = databaseUrl ? neon(databaseUrl) : null;
export const db = sql ? drizzle(sql, { schema }) : null;
