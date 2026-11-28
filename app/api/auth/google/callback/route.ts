import { timingSafeEqual } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { completeAuth } from "@/lib/google";

const safeEq = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const back = (status: string) => {
    const res = NextResponse.redirect(new URL(`/?google=${encodeURIComponent(status)}`, req.nextUrl.origin));
    res.cookies.delete({ name: "divina_oauth_state", path: "/api/auth/google" });
    return res;
  };
  if (q.get("error")) return back(`error:${q.get("error")}`);
  const state = q.get("state"), code = q.get("code");
  const expected = req.cookies.get("divina_oauth_state")?.value;
  if (!state || !expected || !safeEq(state, expected)) return back("error:state_mismatch");
  if (!code) return back("error:missing_code");
  try { await completeAuth(code); return back("connected"); }
  catch (e) { console.error("google callback failed", e); return back("error:token_exchange_failed"); }
}
