import { type KeyboardEvent, type ReactNode, useRef } from "react";
import { moveIndex } from "../a11y/keys";
import { cx } from "./cx";

export interface TableColumn<T> {
  readonly key: string;
  readonly header: ReactNode;
  readonly render: (row: T) => ReactNode;
  /** Right-aligned tabular figures. */
  readonly numeric?: boolean;
  /** CSS width of the column. */
  readonly width?: number | string;
}

export interface TableProps<T> {
  columns: readonly TableColumn<T>[];
  rows: readonly T[];
  getKey: (row: T, index: number) => string | number;
  /** Accessible name of the table. */
  label: string;
  selectedKey?: string | number | null;
  /** Click, Enter or Space on a row; makes rows focusable (arrows, Home/End move between them). */
  onSelect?: (row: T, index: number) => void;
  isDisabled?: (row: T, index: number) => boolean;
  /** Shown in the body when there are no rows (an `EmptyState`). */
  empty?: ReactNode;
  /** Scroll height of the body (the header stays). */
  maxHeight?: number | string;
  className?: string;
}

/** A data table on a plate: label headers, tabular numbers, the selected row cut and lit. */
export function Table<T>({ columns, rows, getKey, label, selectedKey = null, onSelect, isDisabled, empty, maxHeight, className }: TableProps<T>) {
  const refs = useRef<(HTMLTableRowElement | null)[]>([]);
  const disabled = (index: number): boolean => {
    const row = rows[index];
    return row === undefined || (isDisabled?.(row, index) ?? false);
  };
  const select = (index: number): void => {
    const row = rows[index];
    if (row !== undefined && !disabled(index)) onSelect?.(row, index);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, index: number) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      select(index);
      return;
    }
    const next = moveIndex(rows.length, index, event.key, { isDisabled: disabled, pageSize: 8 });
    if (next === null) return;
    event.preventDefault();
    refs.current[next]?.focus();
  };
  const selectedIndex = rows.findIndex((row, index) => getKey(row, index) === selectedKey);
  const tabStop = selectedIndex >= 0 ? selectedIndex : rows.findIndex((_, index) => !disabled(index));

  return (
    <div className={cx("il-table-wrap", className)} style={maxHeight === undefined ? undefined : { maxHeight }}>
      <table className="il-table" aria-label={label}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={column.numeric ? "il-table__num" : undefined} style={column.width === undefined ? undefined : { width: column.width }}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && empty !== undefined && (
            <tr className="il-table__empty">
              <td colSpan={columns.length}>{empty}</td>
            </tr>
          )}
          {rows.map((row, index) => {
            const key = getKey(row, index);
            const isSelected = key === selectedKey;
            const off = disabled(index);
            return (
              <tr
                key={key}
                ref={(element) => {
                  refs.current[index] = element;
                }}
                className={cx("il-table__row", onSelect && !off && "il-table__row--action", isSelected && "il-table__row--selected", off && "il-table__row--disabled")}
                aria-selected={onSelect ? isSelected : undefined}
                aria-disabled={off || undefined}
                tabIndex={onSelect ? (index === tabStop ? 0 : -1) : undefined}
                onClick={onSelect ? () => select(index) : undefined}
                onKeyDown={onSelect ? (event) => onKeyDown(event, index) : undefined}
              >
                {columns.map((column) => (
                  <td key={column.key} className={column.numeric ? "il-table__num" : undefined}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
