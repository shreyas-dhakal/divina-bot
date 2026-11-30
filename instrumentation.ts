/** Starts the autonomous newsletter loop once per server process. Controlled by the Autopilot switch in the UI. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const g = globalThis as { __divinaTimer?: ReturnType<typeof setInterval> };
  if (g.__divinaTimer) return;
  const minutes = Math.max(5, Number(process.env.NEWSLETTER_INTERVAL_MIN) || 15);
  const { tick } = await import("./lib/agent/newsletter");
  g.__divinaTimer = setInterval(() => { void tick().catch((e) => console.error("[newsletter]", e)); }, minutes * 60_000);
  g.__divinaTimer.unref?.();
}
