import type { ReactNode } from "react";
import { useUiText } from "../context";
import { Avatar } from "./Avatar";
import { cx } from "./cx";
import { IconPlus } from "./icons";

export interface CharacterDetail {
  readonly label: string;
  readonly value: ReactNode;
}

export interface CharacterCardProps {
  name: string;
  /** Job, state id or a status line under the name. */
  subtitle?: ReactNode;
  /** Mugshot URL (see `Avatar`). */
  avatar?: string | null;
  /** Label/value rows: date of birth, cash, bank, last played. */
  details?: readonly CharacterDetail[];
  /** Corner badge, e.g. "Dead" or "New". */
  badge?: ReactNode;
  selected?: boolean;
  disabled?: boolean;
  /** Makes the card pressable (the character list of a selector). */
  onSelect?: () => void;
  /** Buttons under the details (Play, Delete), shown when selected or when there is no `onSelect`. */
  actions?: ReactNode;
  className?: string;
}

/** A character summary for the character selector, boss menus and profiles. */
export function CharacterCard({ name, subtitle, avatar, details, badge, selected = false, disabled = false, onSelect, actions, className }: CharacterCardProps) {
  const head = (
    <>
      <Avatar name={name} src={avatar ?? null} size={48} />
      <span className="il-charcard__names">
        <span className="il-charcard__name">{name}</span>
        {subtitle && <span className="il-charcard__subtitle">{subtitle}</span>}
      </span>
      {badge && <span className="il-charcard__badge">{badge}</span>}
    </>
  );
  return (
    <article className={cx("il-charcard", selected && "il-charcard--selected", disabled && "il-charcard--disabled", className)} aria-label={name}>
      {onSelect ? (
        <button type="button" className="il-charcard__head il-charcard__head--action" aria-pressed={selected} disabled={disabled} onClick={onSelect}>
          {head}
        </button>
      ) : (
        <div className="il-charcard__head">{head}</div>
      )}
      {details && details.length > 0 && (
        <dl className="il-charcard__details">
          {details.map((detail) => (
            <div key={detail.label} className="il-charcard__detail">
              <dt>{detail.label}</dt>
              <dd>{detail.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {actions && (selected || !onSelect) && <div className="il-charcard__actions">{actions}</div>}
    </article>
  );
}

export interface NewCharacterCardProps {
  onCreate: () => void;
  /** Default the kit's "Create character". */
  label?: string;
  /** e.g. "2 of 4 slots used". */
  hint?: ReactNode;
  disabled?: boolean;
  className?: string;
}

/** The empty-slot card of a character selector. */
export function NewCharacterCard({ onCreate, label, hint, disabled = false, className }: NewCharacterCardProps) {
  const t = useUiText();
  return (
    <button type="button" className={cx("il-charcard", "il-charcard--new", className)} disabled={disabled} onClick={onCreate}>
      <span className="il-charcard__plus">
        <IconPlus size={22} />
      </span>
      <span className="il-charcard__name">{label ?? t("new_character")}</span>
      {hint && <span className="il-charcard__subtitle">{hint}</span>}
    </button>
  );
}
