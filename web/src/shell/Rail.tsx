import { Fragment, useRef, type KeyboardEvent } from 'react';
import { KeyCap, cx, moveIndex } from '@illume';
import { useLocales } from '../locales/i18n';
import type { Section } from '../sections';

interface RailProps {
  sections: readonly Section[];
  active: Section | undefined;
  onOpen: (section: Section) => void;
}

/** The sections of this visit as vertical tabs, grouped (character, clothing, outfits, tattoos); Q / E anywhere */
export function Rail({ sections, active, onOpen }: RailProps) {
  const { ui } = useLocales();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const grouped = new Set(sections.map(section => section.group)).size > 1;
  const activeIndex = sections.findIndex(section => section.id === active?.id);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = moveIndex(sections.length, activeIndex, event.key, { wrap: true });
    if (next === null) return;
    event.preventDefault();
    refs.current[next]?.focus();
    onOpen(sections[next]);
  };

  return (
    <nav className="ap-rail" aria-label={ui.shell.sections}>
      <div className="ap-rail__head">
        <KeyCap>Q</KeyCap>
        <span className="il-label">{active ? ui.shell.groups[active.group] : ui.shell.sections}</span>
        <KeyCap>E</KeyCap>
      </div>
      <div className="ap-rail__list" role="tablist" aria-orientation="vertical" aria-label={ui.shell.sections} onKeyDown={onKeyDown}>
        {sections.map((section, index) => {
          const selected = index === activeIndex;
          const Icon = section.icon;
          const startsGroup = grouped && (index === 0 || sections[index - 1].group !== section.group);
          return (
            <Fragment key={section.id}>
              {startsGroup && (
                <span className="ap-rail__group il-label" aria-hidden="true">
                  {ui.shell.groups[section.group]}
                </span>
              )}
              <button
                ref={element => {
                  refs.current[index] = element;
                }}
                type="button"
                role="tab"
                aria-selected={selected}
                tabIndex={selected ? 0 : -1}
                className={cx('ap-rail__item', selected && 'il-cut is-active')}
                onClick={() => onOpen(section)}
              >
                <Icon size={16} />
                <span className="ap-rail__label">{section.label}</span>
                {section.count !== undefined && <span className="ap-rail__count">{section.count}</span>}
              </button>
            </Fragment>
          );
        })}
      </div>
    </nav>
  );
}
