// @illenium/ui: the React design system of every illenium NUI. Import the stylesheet once: `import "@illenium/ui/styles.css"`.

// NUI bridge
export { configureNui, emitNui, fetchNui, isMockMode, mockNui, NuiError, nuiResourceName, onNuiMessage, type NuiOptions } from "./nui/bridge";
export { useEscape, useFocusTrap, useNuiEvent, useVisibility, type Visibility, type VisibilityOptions } from "./nui/hooks";
export { createNui, type TypedNui } from "./nui/typed";
export type * from "./protocol";

// Keyboard and focus
export { pushEscapeLayer, type EscapeLayerOptions } from "./a11y/escape";
export { createFocusTrap, cycleTab, tabbables, type FocusTrap, type FocusTrapOptions } from "./a11y/focus";
export { moveIndex, type MoveOptions } from "./a11y/keys";

// Theme
export { UiProvider, type UiProviderProps } from "./provider";
export { applyScreenScale, documentZoom, REFERENCE_HEIGHT, screenScale } from "./screen";
export { DEFAULT_STRINGS, useTheme, useUi, useUiText, type UiContextValue, type UiStringKey, type UiStrings, type UiTranslate } from "./context";
export { DAYLIGHT_HOURS, resolveLight, THEME_DEFAULTS, THEME_DENSITIES, THEME_LIGHTS, type ThemeDensity, type ThemeLight, type UiTheme } from "./theme/defaults";
export { contrastRatio, normalizeTheme, readableOn, themeVars, tokens } from "./theme/tokens";

// Formatting
export { formatMoney, formatMoneyCompact, parseMoney, type MoneyFormatOptions, type MoneyParseError, type MoneyParseOptions, type MoneyParseResult } from "./format/money";
export { clampNumber, parseNumber, stepNumber, type NumberBounds, type NumberParseError, type NumberParseResult } from "./format/number";
export { ageOn, daysInMonth, parseIsoDate, toIsoDate, type DateParts } from "./format/date";

// Components
export { Avatar, initials, type AvatarProps } from "./components/Avatar";
export { Badge, type BadgeProps, type BadgeTone } from "./components/Badge";
export { Button, IconButton, type ButtonProps, type ButtonVariant, type IconButtonProps } from "./components/Button";
export { CharacterCard, NewCharacterCard, type CharacterCardProps, type CharacterDetail, type NewCharacterCardProps } from "./components/CharacterCard";
export { Checkbox, type CheckboxProps } from "./components/Checkbox";
export { DateField, type DateFieldProps } from "./components/DateField";
export {
  ConfirmDialog,
  ConfirmProvider,
  Dialog,
  InputDialog,
  useConfirm,
  type ConfirmDialogProps,
  type ConfirmOptions,
  type DialogProps,
  type InputDialogField,
  type InputDialogProps,
} from "./components/Dialog";
export { EmptyState, type EmptyStateProps } from "./components/EmptyState";
export { FieldShell, TextField, Toggle, useFieldIds, type FieldBaseProps, type FieldIds, type TextFieldProps, type ToggleProps } from "./components/Field";
export * from "./components/icons";
export { KeyBar, KeyCap, type KeyBarItem, type KeyBarProps, type KeyCapProps } from "./components/KeyCap";
export { KeyHint, type KeyHintProps } from "./components/KeyHint";
export { List, ListItem, VirtualList, type ListItemProps, type ListProps, type VirtualListProps, type VirtualRowState } from "./components/List";
export { ContextMenu, Menu, type ContextMenuProps, type MenuEntry, type MenuItem, type MenuProps } from "./components/Menu";
export { MoneyField, NumberField, type MoneyFieldProps, type NumberFieldProps } from "./components/NumberField";
export { Plate, ToneText, type PlateProps, type Tone, type ToneTextProps } from "./components/Plate";
export { ProgressBar, ProgressCircle, type ProgressBarProps, type ProgressCircleProps } from "./components/Progress";
export { SelectField, type SelectFieldProps, type SelectOption } from "./components/Select";
export { Slider, type SliderProps } from "./components/Slider";
export { Slot, type SlotProps } from "./components/Slot";
export { Spinner, type SpinnerProps } from "./components/Spinner";
export { RingStat, StatBar, statFraction, type RingStatProps, type StatBarProps, type StatColor } from "./components/Stat";
export { Banner, ErrorState, LoadingState, Skeleton, type BannerProps, type ErrorStateProps, type LoadingStateProps, type SkeletonProps } from "./components/States";
export { Table, type TableColumn, type TableProps } from "./components/Table";
export { Tabs, type TabItem, type TabsProps } from "./components/Tabs";
export { ToastProvider, useToast, type ToastApi } from "./components/Toast";
export { Tooltip, type TooltipProps } from "./components/Tooltip";
export { Panel, Window, type PanelProps, type WindowProps } from "./components/Window";
export { cx } from "./components/cx";
