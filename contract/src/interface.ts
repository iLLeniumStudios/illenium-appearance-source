// Menus, dialogs, notices, key hints and progress bars outside the editor (feature `interface`; Config.Interface,
// client/interface.lua). A variant without it leaves them to ox_lib.

export interface InterfaceMenuOption {
  title: string;
  description?: string;
  /** Font Awesome name as ox_lib takes it ("fa-solid fa-shirt", "plus") */
  icon?: string;
  iconColor?: string;
  disabled?: boolean;
  /** Something to do, not one of the things to choose from: a button under the list */
  action?: boolean;
  /** Leads to another menu */
  opens?: boolean;
}

export interface InterfaceMenu {
  /** Changes with every menu; goes back with the answer */
  token: number;
  title: string;
  /** Name of the way back to the menu before this one; absent on the first */
  back?: string;
  options: InterfaceMenuOption[];
}

export interface InterfaceInputRow {
  type: "input" | "select";
  label: string;
  description?: string;
  placeholder?: string;
  default?: string | number;
  required?: boolean;
  /** Only shown, e.g. a code to copy */
  disabled?: boolean;
  /** Longest text (input) */
  max?: number;
  /** May stay empty (select) */
  clearable?: boolean;
  options?: { value: string | number; label?: string }[];
}

export interface InterfaceLabels {
  confirm: string;
  cancel: string;
}

export interface InterfaceInput {
  token: number;
  title: string;
  labels: InterfaceLabels;
  rows: InterfaceInputRow[];
}

export interface InterfaceAlert {
  token: number;
  title: string;
  message?: string;
  labels: InterfaceLabels;
}

export interface InterfaceNotice {
  title?: string;
  message?: string;
  kind?: "inform" | "success" | "error" | "warning";
  duration?: number;
  /** ox_lib's names: "top-right", "bottom", "center-left", ... */
  position?: string;
}

/** `text` absent: the hint goes away. A leading `[E]` is the key */
export interface InterfaceHint {
  text?: string;
  position?: string;
}

/** `label` absent: the bar goes away */
export interface InterfaceProgress {
  label?: string;
  duration?: number;
  /** Word for the X key; absent when it cannot be cancelled */
  cancel?: string;
}

export interface InterfaceMessages {
  interface_menu: InterfaceMenu;
  interface_menu_close: Record<string, never>;
  interface_input: InterfaceInput;
  interface_alert: InterfaceAlert;
  interface_dialog_close: Record<string, never>;
  interface_notice: InterfaceNotice;
  interface_hint: InterfaceHint;
  interface_progress: InterfaceProgress;
}

export interface NuiCallbacksInterface {
  interface_menu_select: {
    request: { token: number; action: "select" | "back" | "close"; /** From 1 */ index?: number };
    response: 1;
  };
  /** Input: the values in the order of the rows. Alert: "confirm" or "cancel". Absent: cancelled */
  interface_answer: { request: { token: number; answer?: (string | number | null)[] | "confirm" | "cancel" }; response: 1 };
}
