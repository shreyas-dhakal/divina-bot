import { isProviderConfigured } from "@/lib/llm";
import { getState } from "@/lib/store";

export async function GET(): Promise<Response> {
  const state = await getState();
  const connected = Boolean(state.tokens?.refresh_token);
  return Response.json({
    google: { connected, email: connected ? state.email : undefined },
    provider: state.provider,
    providerConfigured: await isProviderConfigured(state),
  });
}
