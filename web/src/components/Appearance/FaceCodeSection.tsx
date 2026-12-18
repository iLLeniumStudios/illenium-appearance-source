import { useRef, useState } from 'react';
import { FaCopy, FaFileExport, FaFileImport, FaCheck } from 'react-icons/fa';
import {
  createFaceCode,
  parseFaceCode,
  type AppearanceSettings,
  type FaceCode,
  type PedAppearance,
} from '@illenium-appearance/contract';

import { useNuiState } from '../../hooks/nuiState';
import Section from './components/Section';
import Item from './components/Item';
import { ActionButton, Row, StatusText, TextArea } from './components/Controls';

interface Status {
  ok: boolean;
  text: string;
}

interface FaceCodeSectionProps {
  data: PedAppearance;
  settings: AppearanceSettings;
  onImport: (face: FaceCode) => Promise<void>;
}

// Copies the text of a textarea; FiveM's CEF may refuse the async clipboard API, the selection keeps Ctrl+C working
const copyText = async (textArea: HTMLTextAreaElement): Promise<boolean> => {
  textArea.select();
  try {
    await navigator.clipboard.writeText(textArea.value);
    return true;
  } catch {
    return document.execCommand('copy');
  }
};

// Face code export / import (feature faceImportExport): the head as JSON text (contract/src/face.ts)
const FaceCodeSection = ({ data, settings, onImport }: FaceCodeSectionProps) => {
  const { locales } = useNuiState();
  const [mode, setMode] = useState<'export' | 'import'>();
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<Status>();
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  if (!locales) return null;

  const openExport = () => {
    setMode('export');
    setCode(createFaceCode(data));
    setStatus(undefined);
  };

  const openImport = () => {
    setMode('import');
    setCode('');
    setStatus(undefined);
  };

  const handleCopy = async () => {
    if (textAreaRef.current && (await copyText(textAreaRef.current))) {
      setStatus({ ok: true, text: locales.faceCode.copied });
    }
  };

  const handleApply = async () => {
    const result = parseFaceCode(code, settings);
    if (!result.ok) {
      const message = locales.faceCode.errors[result.error];
      setStatus({ ok: false, text: result.field ? `${message} (${result.field})` : message });
      return;
    }
    await onImport(result.face);
    setStatus({ ok: true, text: locales.faceCode.imported });
  };

  return (
    <Section title={locales.faceCode.title} deps={[mode, status]}>
      <Item>
        <Row>
          <ActionButton type="button" style={{ flex: 1 }} onClick={openExport}>
            <FaFileExport size={13} />
            {locales.faceCode.export}
          </ActionButton>
          <ActionButton type="button" style={{ flex: 1 }} onClick={openImport}>
            <FaFileImport size={13} />
            {locales.faceCode.import}
          </ActionButton>
        </Row>
        {mode && (
          <Row>
            <TextArea
              ref={textAreaRef}
              value={code}
              readOnly={mode === 'export'}
              spellCheck={false}
              placeholder={locales.faceCode.placeholder}
              onChange={event => setCode(event.target.value)}
              onFocus={event => mode === 'export' && event.target.select()}
            />
          </Row>
        )}
        {mode === 'export' && (
          <Row>
            <ActionButton type="button" style={{ flex: 1 }} onClick={handleCopy}>
              <FaCopy size={13} />
              {locales.faceCode.copy}
            </ActionButton>
          </Row>
        )}
        {mode === 'import' && (
          <Row>
            <ActionButton type="button" style={{ flex: 1 }} disabled={code.trim() === ''} onClick={handleApply}>
              <FaCheck size={13} />
              {locales.faceCode.apply}
            </ActionButton>
          </Row>
        )}
        {status && <StatusText $ok={status.ok}>{status.text}</StatusText>}
      </Item>
    </Section>
  );
};

export default FaceCodeSection;
