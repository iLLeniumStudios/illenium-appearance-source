// NUI transport (docs/nui-contract.md): callbacks are POSTed to https://<resource>/<name>, messages arrive on `window`
import {
  nuiCallbackUrl,
  type NuiCallbackName,
  type NuiMessages,
  type NuiMessageType,
  type NuiRequest,
  type NuiResponse,
} from '@illenium-appearance/contract';

const TIMEOUT_MS = 15000;

/** Posts a NUI callback; rejects on network failure, timeout or a non-JSON answer */
export async function post<K extends NuiCallbackName>(name: K, ...request: Record<string, never> extends NuiRequest<K> ? [NuiRequest<K>?] : [NuiRequest<K>]): Promise<NuiResponse<K>> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(nuiCallbackUrl(name), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(request[0] ?? {}),
      signal: controller.signal,
    });
    return (await response.json()) as NuiResponse<K>;
  } finally {
    window.clearTimeout(timer);
  }
}

/** Posts a callback whose answer is not needed; failures are logged */
export function send<K extends NuiCallbackName>(name: K, ...request: Record<string, never> extends NuiRequest<K> ? [NuiRequest<K>?] : [NuiRequest<K>]): void {
  post(name, ...request).catch(error => console.error(`[murderface] ${name} failed`, error));
}

/** Registers a handler for a Lua -> NUI message; returns the unsubscribe function */
export function onMessage<T extends NuiMessageType>(type: T, handler: (payload: NuiMessages[T]) => void): () => void {
  const listener = (event: MessageEvent) => {
    if (event.data?.type === type) handler((event.data.payload ?? {}) as NuiMessages[T]);
  };
  window.addEventListener('message', listener);
  return () => window.removeEventListener('message', listener);
}
