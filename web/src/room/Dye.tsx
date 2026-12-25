import { cx } from '@illume';
import { fmt, useLocales } from '../locales/i18n';
import { Range } from '../ui/Range';
import { Stepper } from '../ui/Stepper';
import { Swatches } from '../ui/Swatches';
import { NOTHING, type Rack } from './rack';

/** Whether the chosen style has more to set than its number and its colours */
export const hasDye = (rack: Rack): boolean =>
  rack.dyes.length > 0 || rack.strength !== undefined || rack.fades !== undefined;

/** Hair dye, makeup colours and how strong they show */
export function Dye({ rack, className }: { rack: Rack; className?: string }) {
  const { ui, headOverlays } = useLocales();
  const bare = rack.value === NOTHING;
  const { fades, strength } = rack;
  return (
    <section className={cx('rm-dye', bare && 'is-bare', className)} aria-label={rack.label}>
      {rack.dyes.map(dye => (
        <div key={dye.label}>
          <h3>{dye.label}</h3>
          <Swatches
            label={dye.label}
            colours={dye.colours}
            value={dye.value}
            columns={16}
            describe={value => fmt(ui.grid.colour, value + 1, dye.colours.length)}
            onChange={dye.pick}
          />
        </div>
      ))}
      {(strength || fades) && (
        <div className="rm-dye__set">
          {strength && (
            <Range
              label={headOverlays.opacity}
              settings={strength.settings}
              value={strength.value}
              onChange={strength.change}
            />
          )}
          {fades && (
            <Stepper
              label={headOverlays.hair.fade}
              values={[NOTHING, ...fades.list.keys()]}
              value={fades.value}
              format={index => (index < 0 ? ui.appearance.fadeNone : fades.list[index].label)}
              onChange={fades.pick}
            />
          )}
        </div>
      )}
    </section>
  );
}
