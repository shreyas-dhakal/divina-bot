// OWNER: google-oauth worker.
import { google } from "googleapis";
import type { Credentials, OAuth2Client } from "google-auth-library";
import { getState, patchState } from "./store";

export const SCOPES = [
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.readonly",
  "openid", "email",
];

export const REDIRECT_URI =
  process.env.GOOGLE_REDIRECT_URI || "http://localhost:3000/api/auth/google/callback";

/** Fresh unauthenticated OAuth client. Throws a clear error if env is not configured. */
export function newOAuthClient(): OAuth2Client {
  const id = process.env.GOOGLE_CLIENT_ID, secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) {
    throw new Error("Google OAuth is not configured: set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local (see README 'Google setup').");
  }
  return new google.auth.OAuth2(id, secret, REDIRECT_URI);
}

/** Consent URL; offline + prompt=consent so Google always returns a refresh token. */
export function getConsentUrl(state: string): string {
  return newOAuthClient().generateAuthUrl({
    access_type: "offline", prompt: "consent", scope: SCOPES, state, include_granted_scopes: true,
  });
}

/** Merge new credentials over stored ones (Google only sends refresh_token on first consent). */
async function persistTokens(t: Credentials, email?: string) {
  const prev = (await getState()).tokens ?? {};
  await patchState({ tokens: { ...prev, ...t }, ...(email ? { email } : {}) });
}

/** Exchange an auth code, read the email from the verified id_token, and persist everything. */
export async function completeAuth(code: string): Promise<string | undefined> {
  const client = newOAuthClient();
  const { tokens } = await client.getToken(code);
  if (!tokens.refresh_token && !(await getState()).tokens?.refresh_token) {
    throw new Error("Google returned no refresh token; remove Divina from https://myaccount.google.com/permissions and reconnect.");
  }
  let email: string | undefined;
  if (tokens.id_token) {
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: process.env.GOOGLE_CLIENT_ID });
    email = ticket.getPayload()?.email;
  }
  await persistTokens(tokens, email);
  return email;
}

export async function isConnected(): Promise<{ connected: boolean; email?: string }> {
  const s = await getState();
  return s.tokens?.refresh_token ? { connected: true, email: s.email } : { connected: false };
}

/** Authed client with refresh tokens persisted via lib/store. Throws if not connected. */
export async function getAuthClient(): Promise<OAuth2Client> {
  const { tokens } = await getState();
  if (!tokens?.refresh_token) throw new Error("Google account not connected. Connect it via /api/auth/google.");
  const client = newOAuthClient();
  client.setCredentials(tokens as Credentials);
  client.on("tokens", (t) => { persistTokens(t).catch((e) => console.error("persist tokens failed", e)); });
  return client;
}

/** Revoke (best effort) and forget stored credentials. */
export async function disconnect(): Promise<void> {
  const tok = (await getState()).tokens as Credentials | undefined;
  const toRevoke = tok?.refresh_token || tok?.access_token;
  if (toRevoke) await newOAuthClient().revokeToken(toRevoke).catch(() => {});
  await patchState({ tokens: undefined, email: undefined });
}
