import { IconButton } from '@illume';
import { useLocales } from '../locales/i18n';
import type { GridMode } from '../editor/gridMode';
import { IconGrid, IconNumbers, IconStar } from '../icons';

export interface NumberChipProps {
  /** The number shown ("—" for none) */
  label: string;
  wearing?: boolean;
  owned?: boolean;
  favourite?: boolean;
  /** Price or status text (a quote line, the server's price) */
  price?: string;
}

/** Numbers mode tile: the number on a plate, its marks (wearing / owned / favourite) and price under it */
export function NumberChip({ label, wearing, owned, favourite, price }: NumberChipProps) {
  return (
    <>
      <span className="ap-chipnum__num il-num">{label}</span>
      {(wearing || owned || favourite) && (
        <span className="ap-chipnum__marks" aria-hidden="true">
          {wearing && <span className="ap-chipnum__mark ap-chipnum__mark--wearing" />}
          {owned && <span className="ap-chipnum__mark ap-chipnum__mark--owned" />}
          {favourite && <IconStar size={9} filled />}
        </span>
      )}
      {price !== undefined && <span className="ap-chipnum__price">{price}</span>}
    </>
  );
}

/** Switches a list between image tiles and numbers; the choice is remembered */
export function GridModeToggle({ mode, onChange }: { mode: GridMode; onChange: (mode: GridMode) => void }) {
  const { ui } = useLocales();
  const numbers = mode === 'numbers';
  return (
    <IconButton
      size="sm"
      variant="secondary"
      label={numbers ? ui.grid.showImages : ui.grid.showNumbers}
      aria-pressed={numbers}
      icon={numbers ? <IconGrid size={15} /> : <IconNumbers size={15} />}
      onClick={() => onChange(numbers ? 'grid' : 'numbers')}
    />
  );
}

/** Numbers mode geometry at 1080p: six chips a row */
export const NUMBER_COLUMNS = 6;
export const NUMBER_ROW_HEIGHT = 50;
