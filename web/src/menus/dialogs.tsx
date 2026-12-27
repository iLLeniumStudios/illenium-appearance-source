import { useId, useState, type FormEvent } from 'react';
import type { InterfaceAlert, InterfaceInput, InterfaceInputRow } from '@illenium-appearance/contract';
import { Button, ConfirmDialog, Dialog, SelectField, TextField } from '@illume';
import { useLocales } from '../locales/i18n';
import { send } from '../nui';

type Value = string | number | null;

const startOf = (row: InterfaceInputRow): Value => {
  if (row.type === 'input') return String(row.default ?? '');
  // Ranks come as numbers, their default as text
  return row.options?.find(option => String(option.value) === String(row.default))?.value ?? null;
};

/** The questions of a menu: text fields and choices. Enter answers, Escape cancels */
export function InputQuestion({ question }: { question: InterfaceInput }) {
  const { thumbnails } = useLocales();
  const form = useId();
  const { token, title, rows, labels } = question;
  const [values, setValues] = useState<Value[]>(() => rows.map(startOf));
  const readOnly = rows.every(row => row.disabled);
  const missing = rows.some((row, at) => row.required && String(values[at] ?? '').trim() === '');

  const cancel = () => send('interface_answer', { token });
  const change = (at: number, value: Value) => setValues(values.map((old, i) => (i === at ? value : old)));
  const answer = (event: FormEvent) => {
    event.preventDefault();
    if (!missing) send('interface_answer', { token, answer: values });
  };

  return (
    <Dialog
      open
      onClose={cancel}
      title={title}
      size="sm"
      footer={
        readOnly ? (
          <Button variant="primary" data-autofocus onClick={cancel}>
            {thumbnails.close}
          </Button>
        ) : (
          <>
            <Button onClick={cancel}>{labels.cancel}</Button>
            <Button variant="primary" type="submit" form={form} disabled={missing}>
              {labels.confirm}
            </Button>
          </>
        )
      }
    >
      <form id={form} className="il-dialog__body rm-ask" onSubmit={answer} noValidate>
        {rows.map((row, at) =>
          row.type === 'select' ? (
            <SelectField<string | number>
              key={at}
              label={row.label}
              hint={row.description}
              required={row.required}
              disabled={row.disabled}
              value={values[at] ?? (row.clearable ? '' : null)}
              options={[
                ...(row.clearable ? [{ value: '', label: '–' }] : []),
                ...(row.options ?? []).map(({ value, label }) => ({ value, label: label ?? String(value) })),
              ]}
              onChange={value => change(at, value === '' ? null : value)}
            />
          ) : (
            <TextField
              key={at}
              label={row.label}
              hint={row.description}
              placeholder={row.placeholder}
              required={row.required}
              readOnly={row.disabled}
              maxLength={row.max}
              autoFocus={at === 0 && !row.disabled}
              autoComplete="off"
              spellCheck={false}
              value={String(values[at] ?? '')}
              onFocus={event => row.disabled && event.target.select()}
              onChange={event => change(at, event.target.value)}
            />
          ),
        )}
      </form>
    </Dialog>
  );
}

export function AlertQuestion({ question }: { question: InterfaceAlert }) {
  const { token, title, message, labels } = question;
  return (
    <ConfirmDialog
      open
      title={title}
      message={message}
      confirmLabel={labels.confirm}
      cancelLabel={labels.cancel}
      onConfirm={() => send('interface_answer', { token, answer: 'confirm' })}
      onCancel={() => send('interface_answer', { token, answer: 'cancel' })}
    />
  );
}
