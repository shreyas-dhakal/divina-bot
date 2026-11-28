import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { getConsentUrl } from "@/lib/google";

export async function GET() {
  const state = randomBytes(24).toString("hex");
  let url: string;
  try { url = getConsentUrl(state); }
  catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 500 }); }
  const res = NextResponse.redirect(url);
  res.cookies.set("divina_oauth_state", state, {
    httpOnly: true, sameSite: "lax", path: "/api/auth/google", maxAge: 600,
    secure: process.env.NODE_ENV === "production",
  });
  return res;
}
