import { useCallback, useEffect, useState } from 'react';
import type { EditorOutfit, NearbyPlayer } from '@illenium-appearance/contract';
import { Button, Dialog, LoadingState, useToast } from '@illume';
import { fmt, useLocales } from '../locales/i18n';
import { post } from '../nui';
import { copyText } from '../ui/clipboard';
import { useRoom } from './context';

/** Giving an outfit away: its code for anyone, or the outfit itself to somebody who stands close */
export function ShareDialog({ outfit, onClose }: { outfit: EditorOutfit; onClose: () => void }) {
  const { ui } = useLocales();
  const { has } = useRoom();
  const toast = useToast();
  /** null: the outfit has no code */
  const [code, setCode] = useState<string | null>();
  const [players, setPlayers] = useState<NearbyPlayer[]>();
  const near = has('outfitSharing');

  const lookAround = useCallback(() => {
    post('appearance_get_nearby_players')
      .then(answer => setPlayers(answer.players ?? []))
      .catch(error => {
        console.error(error);
        setPlayers([]);
      });
  }, []);

  useEffect(() => {
    post('appearance_outfit_code', { id: outfit.id })
      .then(answer => setCode(answer.code ?? null))
      .catch(error => {
        console.error(error);
        setCode(null);
      });
    if (near) lookAround();
  }, [outfit.id, near, lookAround]);

  const offer = async (player: NearbyPlayer) => {
    const { success } = await post('appearance_share_outfit', { id: outfit.id, target: player.id });
    toast.show(
      success
        ? { kind: 'success', message: fmt(ui.outfits.offered, player.name) }
        : { kind: 'error', message: ui.outfits.offerFailed },
    );
    if (success) onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={outfit.name}
      size="sm"
      footer={
        code ? (
          <Button
            variant="primary"
            onClick={() => {
              if (copyText(code)) toast.show({ kind: 'success', message: ui.outfits.copied });
            }}
          >
            {ui.outfits.copy}
          </Button>
        ) : undefined
      }
    >
      <div className="rm-share">
        {code === undefined ? (
          <LoadingState rows={1} />
        ) : code === null ? (
          <p>{ui.outfits.codeFailed}</p>
        ) : (
          <>
            <p className="rm-share__code il-num">{code}</p>
            <p>{ui.outfits.codeBody}</p>
          </>
        )}
        {near && (
          <>
            <h3>{ui.outfits.handOff}</h3>
            {!players ? (
              <LoadingState rows={2} />
            ) : (
              <div className="rm-share__near">
                {players.length === 0 && <p>{ui.outfits.nearbyEmpty}</p>}
                {players.map(player => (
                  <Button
                    key={player.id}
                    iconEnd={<small className="il-num">{fmt(ui.outfits.distance, player.distance.toFixed(1))}</small>}
                    onClick={() => void offer(player)}
                  >
                    {player.name}
                  </Button>
                ))}
                <Button
                  variant="ghost"
                  onClick={() => {
                    setPlayers(undefined);
                    lookAround();
                  }}
                >
                  {ui.outfits.refresh}
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}
