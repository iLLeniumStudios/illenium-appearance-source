import { useCallback, useEffect, useRef, useState } from 'react';
import { isQuote, type PedAppearance, type Quote } from '@illenium-appearance/contract';
import { post } from '../nui';

/** NUI API 2: ask again this long after the last change */
export const QUOTE_DEBOUNCE_MS = 250;

export interface QuoteState {
  /** undefined: not a shop, not loaded yet, or the server refused the look */
  quote?: Quote;
  /** The last request failed (prices unknown; saving still works, the server prices it) */
  failed: boolean;
  /** Picks the account the save charges; false when the server refused it */
  setAccount(account: string): Promise<boolean>;
  /** Asks again (after a failed request) */
  retry(): void;
}

/**
 * The server's quote for the look on the ped (feature `cart`): requested again after every change, debounced, and only
 * the newest answer is kept. The UI never computes a price itself.
 */
export function useQuote(enabled: boolean, look: PedAppearance | undefined): QuoteState {
  const [quote, setQuote] = useState<Quote>();
  const [failed, setFailed] = useState(false);
  const request = useRef(0);

  const refresh = useCallback(async () => {
    const id = ++request.current;
    try {
      const answer = await post('appearance_get_cart');
      if (id !== request.current) return;
      setQuote(isQuote(answer) ? answer : undefined);
      setFailed(false);
    } catch (error) {
      if (id !== request.current) return;
      console.error(error);
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    if (!enabled || !look) {
      // Drop answers still on their way
      request.current++;
      return;
    }
    const timer = setTimeout(() => void refresh(), QUOTE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [enabled, look, refresh]);

  const setAccount = useCallback(
    async (account: string) => {
      const accepted = (await post('appearance_set_payment', { account })) === true;
      if (accepted) await refresh();
      return accepted;
    },
    [refresh],
  );

  return { quote: enabled ? quote : undefined, failed: enabled && failed, setAccount, retry: () => void refresh() };
}
