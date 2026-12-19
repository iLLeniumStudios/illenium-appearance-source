/**
 * The typed message protocol between a resource's game client (`@illenium/ui/client`) and its NUI
 * (`@illenium/ui`). Types only plus one guard; no DOM or FiveM globals, so both sides import it.
 *
 * Declare a resource's protocol once, in a file both sides can import (the template keeps it in `web/src/nui.ts`):
 *
 * ```ts
 * export type BankNui = DefineNui<{
 *   messages: { open: { accounts: Account[] } };                       // client → NUI (SendNuiMessage)
 *   callbacks: { withdraw: { request: { amount: number }; response: { ok: boolean } } }; // NUI → client
 * }>;
 * ```
 */
import type { UiTheme } from "./theme/defaults";

/** What `SendNuiMessage` delivers to the NUI window as `MessageEvent.data`. */
export interface NuiEnvelope<A extends string = string, D = unknown> {
  readonly action: A;
  readonly data: D;
}

export interface NuiCallbackShape<Req = unknown, Res = unknown> {
  readonly request: Req;
  readonly response: Res;
}

export interface NuiProtocolShape {
  /** client → NUI messages by action. */
  readonly messages: Record<string, unknown>;
  /** NUI → client callbacks by name (`fetchNui`). */
  readonly callbacks: Record<string, NuiCallbackShape>;
}

export type ToastKind = "info" | "success" | "warning" | "error";

export interface ToastInput {
  readonly kind?: ToastKind;
  readonly title?: string;
  readonly message: string;
  /** Auto-dismiss after this many ms; 0 keeps it until dismissed. Default 5000. */
  readonly durationMs?: number;
}

/** Answer of the built-in `ready` callback, sent by the NUI once it is mounted. */
export interface NuiReadyResponse {
  /** Resolved `ui.*` values; `null` keeps the defaults. */
  readonly theme: UiTheme | null;
}

/** Messages and callbacks every illenium NUI understands; `UiProvider` and `useVisibility` handle them. */
export interface BaseNui {
  readonly messages: {
    /** Resolved `ui.*` tunables; pushed on every live change. */
    readonly theme: UiTheme;
    /** Show or hide the NUI. */
    readonly visible: boolean;
    /** Show a toast. */
    readonly toast: ToastInput;
  };
  readonly callbacks: {
    /** The NUI mounted; the client answers with the current theme. */
    readonly ready: NuiCallbackShape<undefined, NuiReadyResponse>;
    /** The user closed the NUI (Escape or a close button); the client drops NUI focus. */
    readonly close: NuiCallbackShape<undefined, boolean>;
  };
}

/** A resource protocol: its own messages and callbacks plus {@link BaseNui}. */
export interface DefineNui<P extends Partial<NuiProtocolShape>> extends NuiProtocolShape {
  readonly messages: BaseNui["messages"] & (P["messages"] extends object ? P["messages"] : unknown);
  readonly callbacks: BaseNui["callbacks"] & (P["callbacks"] extends object ? P["callbacks"] : unknown);
}

export type NuiMessages<P extends NuiProtocolShape> = P["messages"];
export type NuiMessageAction<P extends NuiProtocolShape> = keyof P["messages"] & string;
export type NuiCallbackName<P extends NuiProtocolShape> = keyof P["callbacks"] & string;
export type NuiRequest<P extends NuiProtocolShape, K extends NuiCallbackName<P>> = P["callbacks"][K]["request"];
export type NuiResponse<P extends NuiProtocolShape, K extends NuiCallbackName<P>> = P["callbacks"][K]["response"];
/** Request argument list: optional when the request type is `undefined`. */
export type NuiRequestArgs<Req> = [Req] extends [undefined] ? [data?: Req] : [data: Req];

/**
 * Body the game client answers a callback with when its handler threw; `fetchNui` rejects with a
 * `NuiError` instead of resolving with it.
 */
export const NUI_ERROR_KEY = "$illeniumNuiError";
export interface NuiErrorBody {
  readonly [NUI_ERROR_KEY]: string;
}

export function isNuiEnvelope(value: unknown): value is NuiEnvelope {
  return typeof value === "object" && value !== null && "action" in value && typeof value.action === "string";
}

export function isNuiErrorBody(value: unknown): value is NuiErrorBody {
  return typeof value === "object" && value !== null && NUI_ERROR_KEY in value && typeof value[NUI_ERROR_KEY] === "string";
}
