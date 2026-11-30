import { getNewsletter, runNewsletter, setEnabled } from "@/lib/agent/newsletter";

export async function GET() {
  return Response.json(await getNewsletter());
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  if (origin && origin !== `${url.protocol}//${request.headers.get("host") ?? url.host}`) {
    return Response.json({ error: "Origin not allowed" }, { status: 403 });
  }
  const body = await request.json().catch(() => ({})) as { action?: string };
  if (body.action === "start") await setEnabled(true);
  else if (body.action === "stop") await setEnabled(false);
  else if (body.action === "run") {
    const result = await runNewsletter({ force: true });
    return Response.json({ ...result, state: await getNewsletter() });
  } else return Response.json({ error: "Unknown action" }, { status: 400 });
  return Response.json(await getNewsletter());
}
