/** Fills the `%d` / `%s` placeholders of a locale string in order (Lua's string.format style) */
export function format(text: string, ...values: (string | number)[]): string {
  let index = 0;
  return text.replace(/%[ds]/g, match => (index < values.length ? String(values[index++]) : match));
}
