/** Two-letter initials from a name, falling back to the email's local part. */
export function initials(name: string | undefined, email: string): string {
  const src = (name?.trim() || email.split("@")[0]).replace(/[._-]+/g, " ");
  const parts = src.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0]?.[1] ?? "")).toUpperCase();
}

export const RSVP_LABEL: Record<string, string> = {
  accepted: "Going", declined: "Declined", tentative: "Maybe", needsAction: "No reply",
};
