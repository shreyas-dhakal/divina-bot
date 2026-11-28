import { generateDigest } from "../../../lib/agent/digest";
import { getState } from "../../../lib/store";

export async function GET(): Promise<Response> {
  return Response.json((await getState()).digest ?? null);
}

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  if (origin && origin !== `${url.protocol}//${host}`) {
    return Response.json({ error: "Origin not allowed" }, { status: 403 });
  }
  try {
    return Response.json(await generateDigest());
  } catch (cause) {
    const error = cause instanceof Error ? cause.message : "Digest generation failed";
    return Response.json({ error }, { status: 500 });
  }
}
