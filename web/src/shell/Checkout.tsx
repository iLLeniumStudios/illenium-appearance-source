import { useSyncExternalStore } from 'react';
import type { CartLine, CartLineStatus, ClothingCart, Tattoo } from '@illenium-appearance/contract';
import {
  Badge,
  Banner,
  Button,
  EmptyState,
  IconButton,
  IconClose,
  KeyCap,
  formatMoney,
  useConfirm,
  useToast,
  Window,
  cx,
  type BadgeTone,
} from '@illume';
import { fmt, useLocales } from '../locales/i18n';
import { slotValue, type SlotRef } from '../editor/appearance';
import { FADE_ZONE } from '../editor/tattooList';
import { IconBag, IconNeedle, IconPiece } from '../icons';
import { useShell } from './context';

const STATUS_TONE: Record<CartLineStatus, BadgeTone> = {
  free: 'neutral',
  owned: 'success',
  buy: 'accent',
  missing: 'warning',
  blocked: 'danger',
};

interface CheckoutProps {
  /** 6.x resources with clothing items: the contract's local cart instead of a server quote */
  legacyCart?: ClothingCart;
  /** List the applied tattoos (the visit edits tattoos) */
  showApplied: boolean;
  onSave: () => void;
}

/** Line of the server quote, or of the 6.x cart (labelled by slot and number) */
function legacyLines(cart: ClothingCart): CartLine[] {
  return cart.lines.map(line => ({
    kind: line.piece.kind,
    id: line.piece.id,
    drawable: line.piece.drawable,
    texture: line.piece.texture,
    label: `#${line.piece.drawable}${line.piece.texture > 0 ? ` (${line.piece.texture})` : ''}`,
    price: line.price,
    status: line.status === 'owned' ? 'owned' : line.status,
  }));
}

/** The right panel: tattoos applied, the bag of tried-on pieces with server prices, the account and the pay button */
export function Checkout({ legacyCart, showApplied, onSave }: CheckoutProps) {
  const locales = useLocales();
  const { ui } = locales;
  const { editor, actions, display, has, thumbnails, quote } = useShell();
  const confirm = useConfirm();
  const toast = useToast();
  useSyncExternalStore(thumbnails.subscribe, thumbnails.getVersion);

  const current = quote.quote;
  const lines = current ? current.lines : legacyCart ? legacyLines(legacyCart) : [];
  const total = current?.total ?? legacyCart?.total;
  const base = current?.base ?? legacyCart?.total;
  const bag = !!current && (lines.length > 0 || display.menu === 'clothing' || display.menu === 'wardrobe');
  const payable = !!current || !!legacyCart;
  const applied: Tattoo[] = showApplied
    ? Object.entries(editor.data.tattoos ?? {})
        .filter(([zone]) => zone !== FADE_ZONE)
        .flatMap(([, list]) => list ?? [])
    : [];

  const putBack = (slot: SlotRef) => void actions.changeSlot(slot, slotValue(editor.initial, slot));
  const accountLabel = (account: string) => ui.cart.accounts[account] ?? account.charAt(0).toUpperCase() + account.slice(1);

  const pickAccount = async (account: string) => {
    if (!(await quote.setAccount(account))) toast.show({ kind: 'error', message: ui.cart.paymentFailed });
  };

  const removeAll = async () => {
    const ok = await confirm({
      title: ui.tattoos.removeAllTitle,
      message: ui.tattoos.removeAllBody,
      confirmLabel: locales.tattoos.deleteAll,
      danger: true,
    });
    if (ok) await actions.removeAllTattoos();
  };

  const title = bag || !showApplied ? ui.cart.title : ui.tattoos.applied;
  const subtitle = bag
    ? lines.length === 1
      ? ui.cart.oneSubtitle
      : fmt(ui.cart.subtitle, lines.length)
    : showApplied
      ? fmt(ui.tattoos.appliedCount, applied.length)
      : undefined;
  const totalText = total !== undefined ? formatMoney(total) : undefined;

  return (
    <Window
      title={title}
      subtitle={subtitle}
      hotkey="B"
      hotkeyLabel={title}
      placement="right"
      width={360}
      maxHeight="none"
      trapFocus={false}
      className="ap-right"
      footer={
        payable ? (
          <>
            {bag && lines.length > 0 && (
              <Button variant="ghost" onClick={() => lines.forEach(line => putBack(line))}>
                {ui.cart.clear}
              </Button>
            )}
            <span className="ap-grow" />
            <Button variant="primary" onClick={onSave} iconEnd={<KeyCap>Enter</KeyCap>}>
              {totalText && total ? fmt(ui.cart.pay, totalText) : ui.shell.save}
            </Button>
          </>
        ) : undefined
      }
    >
      <div className="ap-checkout">
        {showApplied && (
          <section className="ap-checkout__group" aria-label={ui.tattoos.applied}>
            {bag && <h3 className="il-label">{ui.tattoos.applied}</h3>}
            {applied.length === 0 ? (
              <EmptyState icon={<IconNeedle size={24} />} title={ui.tattoos.emptyApplied} description={ui.tattoos.emptyAppliedHint} />
            ) : (
              <ul className="ap-lines il-plate">
                {applied.map(tattoo => (
                  <li key={`${tattoo.zone}:${tattoo.name}`} className="ap-line">
                    <span className="ap-line__art" aria-hidden="true">
                      <IconNeedle size={18} />
                    </span>
                    <span className="ap-line__text">
                      <span className="ap-line__title">{tattoo.label}</span>
                      <span className="ap-line__meta">
                        {locales.tattoos.items[tattoo.zone] ?? tattoo.zone} · {Math.round((tattoo.opacity ?? 1) * 100)}%
                      </span>
                    </span>
                    <IconButton
                      size="sm"
                      label={`${locales.tattoos.delete} ${tattoo.label}`}
                      icon={<IconClose />}
                      onClick={() => void actions.removeTattoo(tattoo)}
                    />
                  </li>
                ))}
              </ul>
            )}
            {applied.length > 1 && (
              <Button size="sm" variant="ghost" onClick={() => void removeAll()}>
                {locales.tattoos.deleteAll}
              </Button>
            )}
          </section>
        )}

        {bag &&
          (lines.length === 0 ? (
            <EmptyState icon={<IconBag size={24} />} title={ui.cart.empty} description={ui.cart.emptyHint} />
          ) : (
            <ul className="ap-lines il-plate" aria-label={ui.cart.title}>
              {lines.map(line => {
                const image = thumbnails.url(line, line.drawable, line.texture);
                return (
                  <li key={`${line.kind}:${line.id}`} className="ap-line">
                    <span className="ap-line__art" aria-hidden="true">
                      {image ? <img src={image} alt="" onError={() => thumbnails.markFailed(image)} /> : <IconPiece size={18} />}
                    </span>
                    <span className="ap-line__text">
                      <span className="ap-line__title">{line.label}</span>
                      <span className="ap-line__meta">
                        <Badge tone={STATUS_TONE[line.status]}>{ui.cart.statuses[line.status]}</Badge>
                      </span>
                      {(line.status === 'missing' || line.status === 'blocked') && (
                        <span className="ap-line__note">{ui.cart.notes[line.status]}</span>
                      )}
                    </span>
                    <span className={cx('ap-line__price il-num', line.price === 0 && 'is-zero')}>{formatMoney(line.price)}</span>
                    <IconButton size="sm" label={fmt(ui.cart.remove, line.label)} icon={<IconClose />} onClick={() => putBack(line)} />
                  </li>
                );
              })}
            </ul>
          ))}

        {quote.failed && <Banner tone="warning" title={ui.cart.unavailable} />}

        {payable && (
          <div className="ap-totals il-plate">
            {base !== undefined && base > 0 && current && (
              <div className="ap-totals__row">
                <span>{ui.cart.storeFee}</span>
                <span className="il-num">{formatMoney(base)}</span>
              </div>
            )}
            <div className="ap-totals__row ap-totals__row--big">
              <span>{ui.cart.total}</span>
              <span className="il-num">{totalText}</span>
            </div>
          </div>
        )}

        {current && current.total > 0 && has('paymentAccounts') && current.accounts.length > 1 && (
          <div className="ap-accounts" role="radiogroup" aria-label={ui.cart.account}>
            <span className="il-label">{ui.cart.account}</span>
            <div className="ap-accounts__list">
              {current.accounts.map(account => {
                const selected = account === current.account;
                return (
                  <button
                    key={account}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={cx('ap-account', selected && 'il-cut is-active')}
                    onClick={() => !selected && void pickAccount(account)}
                  >
                    {accountLabel(account)}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Window>
  );
}
