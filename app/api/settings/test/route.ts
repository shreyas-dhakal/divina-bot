import { askJson } from "@/lib/llm";

export async function POST(): Promise<Response> {
  try {
    const result = await askJson('Return the JSON object {"ready":true} with no other fields.');
    if (!result || typeof result !== "object" || !("ready" in result) || result.ready !== true) {
      return Response.json({ ok: false, error: "The provider returned an unexpected answer." }, { status: 502 });
    }
    return Response.json({ ok: true, sample: { ready: result.ready } });
  } catch (error) {
    return Response.json({
      ok: false,
      error: error instanceof Error ? error.message : "Provider test failed.",
    }, { status: 502 });
  }
}
