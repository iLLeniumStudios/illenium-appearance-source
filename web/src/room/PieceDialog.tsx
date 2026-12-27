import { useEffect, useState, type FormEvent } from 'react';
import type { StaffGroup, StaffPiece } from '@illenium-appearance/contract';
import { Button, Dialog, formatMoney, LoadingState, parseMoney, TextField, useToast } from '@illume';
import type { SlotRef } from '../editor/appearance';
import { MAIN_COLOURS } from '../editor/colours';
import { fmt, useLocales } from '../locales/i18n';
import { useRoom } from './context';
import { useAction } from './hooks';

/** As the server allows (shared/pieces.lua) */
const MAX_NAME = 40;
const MAX_PRICE = 1_000_000_000;
/** From this many jobs and gangs there is a field to find one */
const FIND_FROM = 12;

const idOf = ({ type, name }: StaffGroup): string => `${type}:${name}`;

interface PieceDialogProps {
  slot: SlotRef;
  drawable: number;
  /** What it is called now */
  name: string;
  onClose: () => void;
}

/** Name, price and jobs of one piece, in every store. An empty field keeps the usual */
export function PieceDialog({ slot, drawable, name: title, onClose }: PieceDialogProps) {
  const { ui } = useLocales();
  const { staff, thumbnails } = useRoom();
  const toast = useToast();
  const { busy, run } = useAction();
  const [piece, setPiece] = useState<StaffPiece>();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [colour, setColour] = useState<string>();
  const [only, setOnly] = useState<ReadonlySet<string>>(new Set());
  const [find, setFind] = useState('');
  const { kind, id } = slot;

  useEffect(() => {
    let open = true;
    staff
      .piece({ kind, id }, drawable)
      .then(answer => {
        if (!open) return;
        if (!answer.success) throw new Error('refused');
        setPiece(answer);
        setName(answer.name ?? '');
        setPrice(answer.price === undefined ? '' : String(answer.price));
        setColour(answer.colour);
        setOnly(new Set([...answer.jobs.map(job => `job:${job}`), ...answer.gangs.map(gang => `gang:${gang}`)]));
      })
      .catch(error => {
        console.error(error);
        if (!open) return;
        toast.show({ kind: 'error', message: ui.staff.pieceFailed });
        onClose();
      });
    return () => {
      open = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per piece
  }, [kind, id, drawable]);

  const money = parseMoney(price, { max: MAX_PRICE });
  const wrongPrice = !money.ok && money.error !== 'empty';
  const named = (type: StaffGroup['type']) =>
    [...only].filter(key => key.startsWith(`${type}:`)).map(key => key.slice(type.length + 1));

  const save = (event?: FormEvent) => {
    event?.preventDefault();
    if (!piece || wrongPrice || busy) return;
    void run('staff', async () => {
      const saved = await staff
        .write(slot, drawable, {
          name: name.trim() || undefined,
          price: money.ok ? money.value : undefined,
          colour,
          jobs: named('job'),
          gangs: named('gang'),
        })
        .catch(() => false);
      if (!saved) {
        toast.show({ kind: 'error', message: ui.staff.failed });
        return;
      }
      thumbnails.refresh(slot, drawable);
      onClose();
    });
  };

  const toggle = (key: string) => {
    const next = new Set(only);
    if (!next.delete(key)) next.add(key);
    setOnly(next);
  };
  const words = find.trim().toLowerCase();
  // A job that was removed from the server still shows while it is chosen
  const known = new Set(piece?.groups.map(idOf));
  const groups: StaffGroup[] = [
    ...(piece?.groups ?? []),
    ...[...only]
      .filter(key => !known.has(key))
      .map(key => ({
        type: key.startsWith('job:') ? ('job' as const) : ('gang' as const),
        name: key.slice(key.indexOf(':') + 1),
      }))
      .map(group => ({ ...group, label: group.name })),
  ];
  const shown = groups.filter(
    group =>
      only.has(idOf(group)) || group.label.toLowerCase().includes(words) || group.name.toLowerCase().includes(words),
  );
  const written = name.trim() !== '' || price.trim() !== '' || colour !== undefined || only.size > 0;

  return (
    <Dialog
      open
      onClose={onClose}
      title={title}
      description={ui.staff.pieceBody}
      size="md"
      footer={
        <>
          <Button
            variant="ghost"
            disabled={!written}
            onClick={() => {
              setName('');
              setPrice('');
              setColour(undefined);
              setOnly(new Set());
            }}
          >
            {ui.staff.usual}
          </Button>
          <Button variant="primary" disabled={!piece || wrongPrice || busy !== undefined} onClick={() => save()}>
            {ui.staff.save}
          </Button>
        </>
      }
    >
      {!piece ? (
        <LoadingState rows={3} />
      ) : (
        <form className="rm-write" onSubmit={save}>
          <TextField
            label={ui.staff.name}
            value={name}
            maxLength={MAX_NAME}
            autoFocus
            autoComplete="off"
            spellCheck={false}
            placeholder={piece.name ? undefined : title}
            onChange={event => setName(event.target.value)}
          />
          {piece.usualPrice !== undefined && (
            <TextField
              label={ui.staff.price}
              value={price}
              inputMode="numeric"
              autoComplete="off"
              leading="$"
              placeholder={fmt(ui.staff.usually, formatMoney(piece.usualPrice))}
              error={wrongPrice ? ui.staff.wrongPrice : undefined}
              onChange={event => setPrice(event.target.value)}
            />
          )}
          <div className="rm-write__only" role="group" aria-label={ui.staff.colour}>
            <b>{ui.staff.colour}</b>
            <div className="rm-write__dots">
              {MAIN_COLOURS.map((main, position) => (
                <button
                  key={main}
                  type="button"
                  style={{ background: main }}
                  aria-pressed={colour === main}
                  aria-label={fmt(ui.grid.colour, position + 1, MAIN_COLOURS.length)}
                  onClick={() => setColour(colour === main ? undefined : main)}
                />
              ))}
            </div>
          </div>
          <div className="rm-write__only" role="group" aria-label={ui.staff.onlyFor}>
            <b>{ui.staff.onlyFor}</b>
            {groups.length >= FIND_FROM && (
              <TextField
                label={ui.staff.findGroup}
                hideLabel
                value={find}
                autoComplete="off"
                spellCheck={false}
                placeholder={ui.staff.findGroup}
                onChange={event => setFind(event.target.value)}
              />
            )}
            <div className="rm-write__groups rm-scroll">
              <Button aria-pressed={only.size === 0} onClick={() => setOnly(new Set())}>
                {ui.staff.everybody}
              </Button>
              {shown.map(group => (
                <Button key={idOf(group)} aria-pressed={only.has(idOf(group))} onClick={() => toggle(idOf(group))}>
                  {group.label}
                </Button>
              ))}
            </div>
          </div>
          {/* Enter in a field saves */}
          <button type="submit" hidden />
        </form>
      )}
    </Dialog>
  );
}
