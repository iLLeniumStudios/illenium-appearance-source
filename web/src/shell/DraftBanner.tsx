import { useState } from 'react';
import { Banner, Button, useToast } from '@illume';
import { post } from '../nui';
import { fmt, useLocales } from '../locales/i18n';
import type { AppLocales } from '../locales/en';
import { useShell } from './context';

/** "just now", "12 min ago", "3 h ago" for a unix time in seconds */
export function timeAgo(savedAt: number, now: number, strings: AppLocales['ui']['draft']): string {
  const minutes = Math.floor(Math.max(0, now / 1000 - savedAt) / 60);
  if (minutes < 1) return strings.justNow;
  if (minutes < 60) return fmt(strings.minutes, minutes);
  return fmt(strings.hours, Math.floor(minutes / 60));
}

/** A crash-safe draft was put back on the ped (feature drafts): say so and offer to start over */
export function DraftBanner({ savedAt }: { savedAt: number }) {
  const { ui } = useLocales();
  const { actions } = useShell();
  const toast = useToast();
  const [state, setState] = useState<'shown' | 'busy' | 'gone'>('shown');
  // Read once: the notice describes when the draft was kept, not a live clock
  const [openedAt] = useState(() => Date.now());

  if (state === 'gone') return null;

  const discard = async () => {
    setState('busy');
    try {
      actions.applyUpdate(await post('appearance_discard_draft'));
      setState('gone');
      toast.show({ kind: 'success', message: ui.draft.discarded });
    } catch (error) {
      console.error(error);
      setState('shown');
    }
  };

  return (
    <Banner
      tone="info"
      className="ap-draft"
      title={ui.draft.title}
      message={fmt(ui.draft.message, timeAgo(savedAt, openedAt, ui.draft))}
      action={
        <Button size="sm" loading={state === 'busy'} onClick={() => void discard()}>
          {ui.draft.discard}
        </Button>
      }
    />
  );
}
