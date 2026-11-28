import { z } from "zod";
import { getState, patchState, type State } from "@/lib/store";

const settings = z.object({
  provider: z.enum(["openai", "claude-cli", "codex-cli"]).optional(),
  openaiKey: z.string().trim().optional(),
  model: z.string().trim().optional(),
  searchApiKey: z.string().trim().optional(),
});

function publicSettings({ provider, model, openaiKey, searchApiKey }: State) {
  return Response.json({
    provider,
    model: model || undefined,
    hasOpenaiKey: Boolean(openaiKey?.trim()),
    hasSearchKey: Boolean(searchApiKey?.trim()),
  });
}

export async function GET(): Promise<Response> {
  return publicSettings(await getState());
}

export async function POST(request: Request): Promise<Response> {
  const parsed = settings.safeParse(await request.json().catch(() => undefined));
  if (!parsed.success) {
    return Response.json({ error: "Expected a JSON settings object with a valid provider and string fields." }, { status: 400 });
  }

  const { provider, model, openaiKey, searchApiKey } = parsed.data;
  const patch: Partial<State> = {};
  if (provider !== undefined) patch.provider = provider;
  if (model !== undefined) patch.model = model || undefined;
  if (openaiKey !== undefined) patch.openaiKey = openaiKey || undefined;
  if (searchApiKey !== undefined) patch.searchApiKey = searchApiKey || undefined;

  try {
    return publicSettings(await (Object.keys(patch).length ? patchState(patch) : getState()));
  } catch {
    return Response.json({ error: "Could not save settings." }, { status: 500 });
  }
}
