import { createContext, type FormEvent, type ReactNode, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useUi, useUiText } from "../context";
import { useEscape, useFocusTrap } from "../nui/hooks";
import { Button, IconButton } from "./Button";
import { cx } from "./cx";
import { TextField } from "./Field";
import { IconClose } from "./icons";

export interface DialogProps {
  open: boolean;
  /** Escape, the close button and a backdrop click call it (unless `dismissible` is false). */
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  /** Allows closing with Escape, the backdrop and the close button. Default true. */
  dismissible?: boolean;
  /** `alertdialog` for confirmations that interrupt. Default `dialog`. */
  role?: "dialog" | "alertdialog";
  className?: string;
}

/** Modal dialog over the NUI: focus trapped and restored, Escape closes it before the window below. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  dismissible = true,
  role = "dialog",
  className,
}: DialogProps) {
  const { portal } = useUi();
  const t = useUiText();
  const titleId = useId();
  const descriptionId = useId();
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref, open);
  // Non-dismissible dialogs still own Escape, so it does not fall through to the window below.
  useEscape(() => dismissible && onClose(), open);
  if (!open) return null;

  const dialog = (
    <div className="il-dialog-backdrop" onPointerDown={(event) => dismissible && event.target === event.currentTarget && onClose()}>
      <div
        ref={ref}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className={cx("il-dialog", `il-dialog--${size}`, className)}
      >
        <header className="il-dialog__header">
          <h2 id={titleId} className="il-dialog__title">
            {title}
          </h2>
          {dismissible && <IconButton label={t("close")} icon={<IconClose />} size="sm" onClick={onClose} data-skip-initial-focus />}
        </header>
        {description && (
          <p id={descriptionId} className="il-dialog__description">
            {description}
          </p>
        )}
        {children && <div className="il-dialog__body">{children}</div>}
        {footer && <footer className="il-dialog__footer">{footer}</footer>}
      </div>
    </div>
  );
  return createPortal(dialog, portal ?? document.body);
}

export interface ConfirmOptions {
  title: ReactNode;
  message?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button for destructive actions. */
  danger?: boolean;
}

export interface ConfirmDialogProps extends ConfirmOptions {
  open: boolean;
  /** May return a promise: the button shows a spinner until it settles. */
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

/** Yes/no confirmation; focus starts on Cancel so Enter never confirms a destructive action by accident. */
export function ConfirmDialog({ open, title, message, confirmLabel, cancelLabel, danger = false, onConfirm, onCancel }: ConfirmDialogProps) {
  const t = useUiText();
  const [busy, setBusy] = useState(false);
  const confirm = async (): Promise<void> => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      description={message}
      size="sm"
      role="alertdialog"
      dismissible={!busy}
      footer={
        <>
          <Button data-autofocus onClick={onCancel} disabled={busy}>
            {cancelLabel ?? t("cancel")}
          </Button>
          <Button variant={danger ? "danger" : "primary"} loading={busy} onClick={() => void confirm()}>
            {confirmLabel ?? t("confirm")}
          </Button>
        </>
      }
    />
  );
}

export interface InputDialogField {
  readonly id: string;
  readonly label: string;
  readonly type?: "text" | "number";
  readonly placeholder?: string;
  readonly hint?: string;
  readonly required?: boolean;
  readonly defaultValue?: string;
}

export interface InputDialogProps {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  fields: readonly InputDialogField[];
  submitLabel?: string;
  cancelLabel?: string;
  /** Values by field id; may return a promise (the button shows a spinner until it settles). */
  onSubmit: (values: Readonly<Record<string, string>>) => void | Promise<void>;
  onCancel: () => void;
}

/** A short form in a dialog (ox_lib inputDialog replacement): Enter submits, Escape cancels, focus starts on the first field. */
export function InputDialog({ open, title, description, fields, submitLabel, cancelLabel, onSubmit, onCancel }: InputDialogProps) {
  const t = useUiText();
  const formId = useId();
  const [values, setValues] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setValues(Object.fromEntries(fields.map((field) => [field.id, field.defaultValue ?? ""])));
    setTouched(false);
  }, [open, fields]);

  const missing = (field: InputDialogField): boolean => !!field.required && (values[field.id] ?? "").trim() === "";
  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setTouched(true);
    if (fields.some(missing)) return;
    setBusy(true);
    try {
      await onSubmit(values);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      size="sm"
      dismissible={!busy}
      footer={
        <>
          <Button onClick={onCancel} disabled={busy}>
            {cancelLabel ?? t("cancel")}
          </Button>
          <Button type="submit" form={formId} variant="primary" loading={busy}>
            {submitLabel ?? t("submit")}
          </Button>
        </>
      }
    >
      <form id={formId} className="il-dialog__body" onSubmit={(event) => void submit(event)} noValidate>
        {fields.map((field, index) => (
          <TextField
            key={field.id}
            label={field.label}
            type={field.type ?? "text"}
            inputMode={field.type === "number" ? "decimal" : undefined}
            placeholder={field.placeholder}
            hint={field.hint}
            required={field.required}
            autoFocus={index === 0}
            value={values[field.id] ?? ""}
            error={touched && missing(field) ? t("error_required") : undefined}
            onChange={(event) => setValues((current) => ({ ...current, [field.id]: event.target.value }))}
          />
        ))}
      </form>
    </Dialog>
  );
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn | null>(null);

/** Hosts the dialog behind {@link useConfirm}; `UiProvider` includes it. */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<{ options: ConfirmOptions; resolve: (ok: boolean) => void } | null>(null);
  const confirm = useCallback<ConfirmFn>(
    (options) =>
      new Promise<boolean>((resolve) => {
        setPending((current) => {
          current?.resolve(false);
          return { options, resolve };
        });
      }),
    [],
  );
  const settle = (ok: boolean): void => {
    pending?.resolve(ok);
    setPending(null);
  };
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <ConfirmDialog open={pending !== null} {...(pending?.options ?? { title: "" })} onConfirm={() => settle(true)} onCancel={() => settle(false)} />
    </ConfirmContext.Provider>
  );
}

/** `await confirm({ title, message, danger })` resolves true when the user confirms. */
export function useConfirm(): ConfirmFn {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error("useConfirm needs a UiProvider (or ConfirmProvider) above it");
  return confirm;
}
