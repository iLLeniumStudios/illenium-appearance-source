import { useId, useState } from 'react';
import { createFaceCode, parseFaceCode } from '@illenium-appearance/contract';
import { Button, Dialog, useToast } from '@illume';
import { useLocales } from '../locales/i18n';
import { useShell } from '../shell/context';
import { copyText } from '../ui/clipboard';

/** Face code export (copy) or import (paste and apply) of the head; feature faceImportExport */
export function FaceCodeDialog({ mode, onClose }: { mode: 'export' | 'import'; onClose: () => void }) {
  const locales = useLocales();
  const { faceCode } = locales;
  const { editor, actions } = useShell();
  const toast = useToast();
  const id = useId();
  const [exported] = useState(() => createFaceCode(editor.data));
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();

  const apply = async () => {
    const result = parseFaceCode(text, editor.settings);
    if (!result.ok) {
      setError(faceCode.errors[result.error]);
      return;
    }
    await actions.importFace(result.face);
    toast.show({ kind: 'success', message: faceCode.imported });
    onClose();
  };

  const exporting = mode === 'export';
  return (
    <Dialog
      open
      onClose={onClose}
      title={exporting ? faceCode.export : faceCode.import}
      size="md"
      footer={
        exporting ? (
          <Button
            variant="primary"
            onClick={() => {
              if (copyText(exported)) toast.show({ kind: 'success', message: faceCode.copied });
            }}
          >
            {faceCode.copy}
          </Button>
        ) : (
          <Button variant="primary" disabled={text.trim() === ''} onClick={() => void apply()}>
            {faceCode.apply}
          </Button>
        )
      }
    >
      <div className={error ? 'il-field il-field--invalid' : 'il-field'}>
        <label className="il-field__label" htmlFor={id}>
          {faceCode.title}
        </label>
        <textarea
          id={id}
          className="ap-code-area"
          readOnly={exporting}
          autoFocus
          value={exporting ? exported : text}
          placeholder={faceCode.placeholder}
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          onFocus={event => exporting && event.currentTarget.select()}
          onChange={event => {
            setText(event.target.value);
            setError(undefined);
          }}
        />
        {error && (
          <p className="il-field__description il-field__error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
