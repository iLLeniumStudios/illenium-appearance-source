import type { ClothingCart } from '@illenium-appearance/contract';
import { cx, formatMoney, KeyCap } from '@illume';
import { fmt, useLocales } from '../locales/i18n';
import { useRoom } from './context';
import { Act, Count, Quiet } from './parts';

interface TillProps {
  /** 6.x resources with clothing items: the contract's local cart instead of a server quote */
  legacyCart: ClothingCart | undefined;
  /** Something differs from the look the visit started with */
  changed: boolean;
  busy: boolean;
  onSave: () => void;
  onLeave: () => void;
  onAccount: () => void;
  onPutAllBack: () => void;
  /** undefined: not staff */
  onStaff?: () => void;
}

/** What it costs, from which account, paying and leaving. The server prices and refuses; this only shows it. */
export function Till({ legacyCart, changed, busy, onSave, onLeave, onAccount, onPutAllBack, onStaff }: TillProps) {
  const { ui } = useLocales();
  const { editor, display, quote, has } = useRoom();
  const { quote: current, failed, retry } = quote;
  const total = current?.total ?? legacyCart?.total;
  const missing = current ? current.lines.some(line => line.status === 'missing') : !!legacyCart?.missing;
  const blocked = !!current?.lines.some(line => line.status === 'blocked');
  const account = current && current.total > 0 ? current.account : undefined;
  const accountLabel = account && (ui.cart.accounts[account] ?? account.charAt(0).toUpperCase() + account.slice(1));
  const choice = has('paymentAccounts') && (current?.accounts.length ?? 0) > 1;

  return (
    <footer className="rm-till">
      {failed ? (
        <div className="rm-till__fail">
          <p>{ui.cart.unavailable}</p>
          <Quiet hotkey="R" onClick={retry}>
            {ui.shell.retry}
          </Quiet>
        </div>
      ) : (
        total !== undefined &&
        (total > 0 || display.menu === 'clothing') && (
          <div className="rm-till__sum">
            <Count value={total} className={cx('rm-till__total', current?.short && 'is-short')} />
            {accountLabel &&
              (choice ? (
                <Quiet hotkey="C" onClick={onAccount}>
                  {accountLabel}
                </Quiet>
              ) : (
                <span>{accountLabel}</span>
              ))}
          </div>
        )
      )}
      {current && current.base > 0 && current.lines.length > 0 && (
        <p className="rm-till__fee">
          {ui.cart.storeFee} <span className="il-num">{formatMoney(current.base)}</span>
        </p>
      )}
      {current?.short && <p className="rm-till__bad">{ui.room.short}</p>}
      {(missing || blocked) && (
        <p className="rm-till__bad">{missing ? ui.cart.notes.missing : ui.cart.notes.blocked}</p>
      )}
      <Act hotkey="Enter" busy={busy} disabled={current?.short} onClick={onSave}>
        {total ? fmt(ui.cart.pay, formatMoney(total)) : ui.shell.save}
      </Act>
      <div className="rm-till__quiet">
        {editor.config.enableExit && (
          <Quiet hotkey="Esc" onClick={onLeave}>
            {ui.shell.leave}
          </Quiet>
        )}
        {changed && (
          <button type="button" className="rm-link" onClick={onPutAllBack}>
            {ui.cart.clear}
            <KeyCap>⇧⌫</KeyCap>
          </button>
        )}
        {/* The key works all the time; the row has room for one of the two */}
        {!changed && onStaff && (
          <button type="button" className="rm-link" onClick={onStaff}>
            {ui.staff.title}
            <KeyCap>M</KeyCap>
          </button>
        )}
      </div>
    </footer>
  );
}

/** Nothing is bought in staff mode: what it does, and the way out */
export function StaffTill({ stock, onDone }: { stock: boolean; onDone: () => void }) {
  const { ui } = useLocales();
  return (
    <footer className="rm-till is-staff">
      <h3>{ui.staff.title}</h3>
      <p className="rm-till__note">{stock ? ui.staff.note : ui.staff.noStore}</p>
      <Act hotkey="Esc" onClick={onDone}>
        {ui.staff.done}
      </Act>
    </footer>
  );
}
