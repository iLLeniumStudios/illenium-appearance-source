/**
 * NUI side of the bridge, without React: `fetchNui` (NUI → game client callbacks) and message subscriptions
 * (game client → NUI). In mock mode (a plain browser, or `?mock`) callbacks are answered by handlers registered
 * with `mockNui`, and `emitNui` plays the game client's role.
 */
import { isNuiEnvelope, isNuiErrorBody, NUI_ERROR_KEY } from "../protocol";

declare global {
  interface Window {
    /** Injected by FiveM's CEF into every NUI frame. */
    GetParentResourceName?: () => string;
  }
}

type FetchLike = (input: string, init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
}>;

type MockHandler = (data: unknown) => unknown;

export interface NuiOptions {
  /** Force mock mode on or off. Default: on when not running inside FiveM or when the URL has `?mock`. */
  mock?: boolean;
  /** Resource the callbacks are posted to. Default: `GetParentResourceName()`. */
  resource?: string;
  /** Rejects a callback that gets no answer within this time; 0 waits forever. Default 15000. */
  timeoutMs?: number;
  /** Delay of mock answers, to see loading states in the browser. Default 0. */
  mockDelayMs?: number;
  /** HTTP client of the in-game transport. Default: `fetch`. */
  fetch?: FetchLike;
}

const DEFAULT_TIMEOUT_MS = 15_000;
let options: NuiOptions = {};
const mocks = new Map<string, MockHandler>();

/** Overrides the bridge defaults; call once before rendering (tests reset with `configureNui({})`). */
export function configureNui(next: NuiOptions): void {
  options = { ...next };
}

/** True outside FiveM (plain browser) or with `?mock` in the URL, unless {@link configureNui} says otherwise. */
export function isMockMode(): boolean {
  if (options.mock !== undefined) return options.mock;
  if (typeof window === "undefined") return true;
  return typeof window.GetParentResourceName !== "function" || new URLSearchParams(window.location.search).has("mock");
}

export function nuiResourceName(): string {
  if (options.resource) return options.resource;
  if (typeof window !== "undefined" && typeof window.GetParentResourceName === "function") return window.GetParentResourceName();
  return "mock";
}

/** A callback failed: HTTP error, timeout, or the game client's handler threw (`code` from its answer). */
export class NuiError extends Error {
  constructor(
    readonly event: string,
    readonly code: string,
    message = `NUI callback "${event}" failed: ${code}`,
  ) {
    super(message);
    this.name = "NuiError";
  }
}

/** Answers `fetchNui(event)` in mock mode. Returns the function that removes the handler. */
export function mockNui(event: string, handler: MockHandler): () => void {
  mocks.set(event, handler);
  return () => {
    if (mocks.get(event) === handler) mocks.delete(event);
  };
}

async function fetchMock(event: string, data: unknown): Promise<unknown> {
  const delayMs = options.mockDelayMs;
  // Executor form on purpose: Promise.withResolvers needs Chromium 119, FiveM's CEF is M103.
  if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
  const handler = mocks.get(event);
  if (!handler) {
    console.debug(`[nui mock] no handler for "${event}"`, data);
    return undefined;
  }
  return await handler(data);
}

/**
 * Calls the game client's NUI callback `event` (`RegisterNuiCallback`) with JSON `data` and resolves with its answer.
 * Rejects with {@link NuiError} on HTTP errors, a timeout, or an error answer from `@illenium/ui/client`.
 */
export async function fetchNui<Res = unknown>(event: string, data?: unknown): Promise<Res> {
  if (isMockMode()) return (await fetchMock(event, data)) as Res;

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : undefined;
  const http: FetchLike = options.fetch ?? fetch;
  try {
    const response = await http(`https://${nuiResourceName()}/${event}`, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=UTF-8" },
      body: JSON.stringify(data ?? null),
      signal: controller.signal,
    });
    if (!response.ok) throw new NuiError(event, `http_${response.status}`);
    const text = await response.text();
    const body: unknown = text === "" ? undefined : JSON.parse(text);
    if (isNuiErrorBody(body)) throw new NuiError(event, body[NUI_ERROR_KEY]);
    return body as Res;
  } catch (error) {
    if (error instanceof NuiError) throw error;
    if (controller.signal.aborted) throw new NuiError(event, "timeout");
    throw new NuiError(event, "network", `NUI callback "${event}" failed: ${String(error)}`);
  } finally {
    clearTimeout(timer);
  }
}

type MessageHandler = (data: unknown) => void;
const handlers = new Map<string, Set<MessageHandler>>();
let listening = false;

function onWindowMessage(event: MessageEvent): void {
  const message: unknown = event.data;
  if (!isNuiEnvelope(message)) return;
  const set = handlers.get(message.action);
  if (!set) return;
  for (const handler of [...set]) {
    try {
      handler(message.data);
    } catch (error) {
      console.error(`[nui] handler for "${message.action}" failed`, error);
    }
  }
}

/** Runs `handler` for every `{ action, data }` message with this action. Returns the unsubscribe function. */
export function onNuiMessage(action: string, handler: MessageHandler): () => void {
  if (!listening) {
    window.addEventListener("message", onWindowMessage);
    listening = true;
  }
  let set = handlers.get(action);
  if (!set) handlers.set(action, (set = new Set()));
  set.add(handler);
  return () => {
    set.delete(handler);
    if (set.size === 0) handlers.delete(action);
  };
}

/** Delivers a message to the NUI exactly like `SendNuiMessage` does (mock mode, gallery, tests). Synchronous. */
export function emitNui(action: string, data?: unknown): void {
  window.dispatchEvent(new MessageEvent("message", { data: { action, data } }));
}
