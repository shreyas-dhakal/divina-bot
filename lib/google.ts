// OWNER: google-oauth worker. Replace stubs; keep exported signatures.
import type { OAuth2Client } from "google-auth-library";
export const SCOPES = [
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.readonly",
  "openid", "email",
];
export async function isConnected(): Promise<{ connected: boolean; email?: string }> { throw new Error("not implemented"); }
/** Authed client with refresh tokens persisted via lib/store. Throws if not connected. */
export async function getAuthClient(): Promise<OAuth2Client> { throw new Error("not implemented"); }
