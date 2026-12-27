import { useEffect, useState } from 'react';
import type {
  InterfaceAlert,
  InterfaceHint,
  InterfaceInput,
  InterfaceMenu,
  InterfaceNotice,
  InterfaceProgress,
} from '@illenium-appearance/contract';
import { KeyBar, KeyCap, useToast, type ToastKind } from '@illume';
import { onNuiMessage } from '../nui';
import { AlertQuestion, InputQuestion } from './dialogs';
import { MenuPanel } from './MenuPanel';

const KINDS: Record<NonNullable<InterfaceNotice['kind']>, ToastKind> = {
  inform: 'info',
  success: 'success',
  error: 'error',
  warning: 'warning',
};

type Question = { kind: 'input'; ask: InterfaceInput } | { kind: 'alert'; ask: InterfaceAlert };

function Hint({ text, position = 'right-center' }: InterfaceHint) {
  const [, key, words] = /^(?:\[(\w+)\]\s*)?(.*)$/s.exec(text ?? '') ?? [];
  return (
    <div className="rm-hint" data-at={position} role="status">
      {key && <KeyCap>{key}</KeyCap>}
      {words}
    </div>
  );
}

function Progress({ label, duration = 0, cancel }: InterfaceProgress) {
  return (
    <div className="rm-doing" role="status">
      <div>
        <b>{label}</b>
        {cancel && <KeyBar items={[{ keys: ['X'], label: cancel }]} />}
      </div>
      <i>
        <i style={{ animationDuration: `${duration}ms` }} />
      </i>
    </div>
  );
}

/** Menus, dialogs, notices, key hints and progress bars outside the editor (Config.Interface) */
export function Interface({ editing }: { editing: boolean }) {
  const toast = useToast();
  const [menu, setMenu] = useState<InterfaceMenu>();
  const [question, setQuestion] = useState<Question>();
  const [hint, setHint] = useState<InterfaceHint>();
  const [progress, setProgress] = useState<InterfaceProgress & { run: number }>();

  useEffect(
    () =>
      onNuiMessage(message => {
        switch (message.type) {
          case 'interface_menu':
            return setMenu(message.payload);
          case 'interface_menu_close':
            return setMenu(undefined);
          case 'interface_input':
            return setQuestion({ kind: 'input', ask: message.payload });
          case 'interface_alert':
            return setQuestion({ kind: 'alert', ask: message.payload });
          case 'interface_dialog_close':
            return setQuestion(undefined);
          case 'interface_hint':
            return setHint(message.payload.text ? message.payload : undefined);
          case 'interface_progress':
            return setProgress(old => (message.payload.label ? { ...message.payload, run: (old?.run ?? 0) + 1 } : undefined));
          case 'interface_notice': {
            const { title, message: words, kind = 'inform', duration, position } = message.payload;
            // The corner the config names; inside the editor the notices keep their own place
            document.documentElement.dataset.notices = position ?? 'top-right';
            toast.show({ kind: KINDS[kind], title: words ? title : undefined, message: words ?? title ?? '', durationMs: duration });
          }
        }
      }),
    [toast],
  );

  useEffect(() => {
    document.documentElement.toggleAttribute('data-editing', editing);
  }, [editing]);

  return (
    <>
      {hint && !editing && !menu && <Hint {...hint} />}
      {progress && <Progress key={progress.run} {...progress} />}
      {menu && <MenuPanel key={menu.token} menu={menu} />}
      {question?.kind === 'input' && <InputQuestion key={question.ask.token} question={question.ask} />}
      {question?.kind === 'alert' && <AlertQuestion key={question.ask.token} question={question.ask} />}
    </>
  );
}
