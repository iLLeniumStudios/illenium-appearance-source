import {
  nuiCallbackUrl,
  type NuiCallbackName,
  type NuiRequest,
  type NuiResponse,
} from "@illenium-appearance/contract";

const TIMEOUT_MS = 20000;

/** Posts a NUI callback (docs/nui-contract.md) and returns Lua's JSON answer */
export async function post<K extends NuiCallbackName>(
  name: K,
  data?: NuiRequest<K>,
): Promise<NuiResponse<K>> {
  // Not AbortSignal.timeout: it first shipped in Chromium 103, the NUI runtime's version
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(nuiCallbackUrl(name), {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify(data ?? {}),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}
