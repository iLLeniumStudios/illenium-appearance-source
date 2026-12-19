import {
  nuiCallbackUrl,
  type NuiCallbackName,
  type NuiMessage,
  type NuiRequest,
  type NuiResponse,
} from '@illenium-appearance/contract';

const TIMEOUT_MS = 15000;
const RETRIES = 2;

/** A callback Lua did not answer (timed out, not registered) or answered with something that is not JSON */
export class NuiError extends Error {}

async function postOnce(name: string, body: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(nuiCallbackUrl(name), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body,
      signal: controller.signal,
    });
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Posts a NUI callback (docs/nui-contract.md, NUI API 2); retries a timed-out request twice */
export async function post<K extends NuiCallbackName>(name: K, data?: NuiRequest<K>): Promise<NuiResponse<K>> {
  const body = JSON.stringify(data ?? {});
  for (let attempt = 0; ; attempt++) {
    try {
      return (await postOnce(name, body)) as NuiResponse<K>;
    } catch (error) {
      const timedOut = error instanceof DOMException && error.name === 'AbortError';
      if (!timedOut || attempt >= RETRIES) throw new NuiError(`${name} failed: ${String(error)}`);
    }
  }
}

/** Fire and forget: changes the game applies on its own (camera, preview); failures only go to the console */
export function send<K extends NuiCallbackName>(name: K, data?: NuiRequest<K>): void {
  post(name, data).catch(error => console.error(error));
}

/** Calls `handler` for every Lua -> NUI message; returns the unsubscribe */
export function onNuiMessage(handler: (message: NuiMessage) => void): () => void {
  const listener = (event: MessageEvent) => {
    const data = event.data as Partial<NuiMessage> | null;
    if (data && typeof data.type === 'string') handler(data as NuiMessage);
  };
  window.addEventListener('message', listener);
  return () => window.removeEventListener('message', listener);
}
