import type {
  BaseNui,
  NuiCallbackName,
  NuiMessageAction,
  NuiMessages,
  NuiProtocolShape,
  NuiRequest,
  NuiRequestArgs,
  NuiResponse,
} from "../protocol";
import { emitNui, fetchNui, mockNui } from "./bridge";
import { useNuiEvent } from "./hooks";

export interface TypedNui<P extends NuiProtocolShape> {
  /** `fetchNui` typed by the protocol's callbacks. */
  fetch<K extends NuiCallbackName<P>>(event: K, ...args: NuiRequestArgs<NuiRequest<P, K>>): Promise<NuiResponse<P, K>>;
  /** `useNuiEvent` typed by the protocol's messages. */
  useEvent<K extends NuiMessageAction<P>>(action: K, handler: (data: NuiMessages<P>[K]) => void): void;
  /** Mock-mode answer of a callback. */
  mock<K extends NuiCallbackName<P>>(
    event: K,
    handler: (data: NuiRequest<P, K>) => NuiResponse<P, K> | Promise<NuiResponse<P, K>>,
  ): () => void;
  /** Mock-mode message, delivered like `SendNuiMessage`. */
  emit<K extends NuiMessageAction<P>>(action: K, data: NuiMessages<P>[K]): void;
}

/**
 * The bridge typed by a resource's protocol (`DefineNui<…>`), shared with its game client:
 *
 * ```ts
 * const nui = createNui<BankNui>();
 * nui.useEvent("open", (data) => setAccounts(data.accounts));
 * const result = await nui.fetch("withdraw", { amount });
 * ```
 */
export function createNui<P extends NuiProtocolShape = BaseNui>(): TypedNui<P> {
  return {
    fetch: (event, ...args) => fetchNui(event, args[0]),
    useEvent: (action, handler) => useNuiEvent(action, handler),
    mock: (event, handler) => mockNui(event, (data) => handler(data as never)),
    emit: (action, data) => emitNui(action, data),
  };
}
