import { useEffect, useMemo, useRef, useState } from 'react';
import type { InterfaceMenu, InterfaceMenuOption } from '@illenium-appearance/contract';
import { IconButton, KeyBar, TextField, useEscape } from '@illume';
import { useLocales } from '../locales/i18n';
import { send } from '../nui';
import { ICONS, iconName, OTHER_ICON } from './icons';

/** From this many options there is a field to find one */
const FIND_FROM = 10;

const Chevron = ({ back = false }: { back?: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d={back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
  </svg>
);

function OptionFace({ option }: { option: InterfaceMenuOption }) {
  const Icon = option.icon ? (ICONS[iconName(option.icon)] ?? OTHER_ICON) : undefined;
  return (
    <>
      {Icon && <Icon size={24} style={{ color: option.iconColor }} />}
      <span className="rm-menu__words">
        {option.title}
        {option.description && <small>{option.description}</small>}
      </span>
      {option.opens && <Chevron />}
    </>
  );
}

/** A menu outside the editor, in the look of the fitting room's list: arrows and Enter, or the mouse */
export function MenuPanel({ menu }: { menu: InterfaceMenu }) {
  const { ui, thumbnails } = useLocales();
  const [find, setFind] = useState('');
  const list = useRef<HTMLUListElement>(null);
  const words = find.trim().toLowerCase();
  const shown = useMemo(
    () =>
      menu.options
        .map((option, position) => ({ option, index: position + 1 }))
        .filter(({ option }) => option.action ? words === '' : option.title.toLowerCase().includes(words))
        // The list first, then the buttons under it: also the order of the arrow keys
        .sort((a, b) => Number(!!a.option.action) - Number(!!b.option.action)),
    [menu, words],
  );
  const usable = shown.filter(({ option }) => !option.disabled);
  const [chosen, setChosen] = useState<number>();
  const on = usable.some(({ index }) => index === chosen) ? chosen : usable[0]?.index;

  const answer = (action: 'select' | 'back' | 'close', index?: number) =>
    send('interface_menu_select', { token: menu.token, action, index });
  useEscape(() => answer('close'), true, { base: true });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector('.il-dialog-backdrop')) return;
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (step && usable.length > 0) {
        const at = usable.findIndex(({ index }) => index === on);
        setChosen(usable[(at + step + usable.length) % usable.length]?.index);
      } else if (event.key === 'Enter' && on !== undefined && !event.repeat) {
        answer('select', on);
      } else if (event.key === 'Backspace' && menu.back && find === '' && !event.repeat) {
        answer('back');
      } else {
        return;
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => {
    list.current?.querySelector('.is-on')?.scrollIntoView({ block: 'nearest' });
  }, [on]);

  const row = ({ option, index }: (typeof shown)[number]) => (
    <li key={index} className={index === on ? 'rm-row is-on' : 'rm-row'}>
      <button
        type="button"
        className="rm-row__go"
        disabled={option.disabled}
        aria-current={index === on || undefined}
        onPointerMove={() => !option.disabled && setChosen(index)}
        onClick={() => answer('select', index)}
      >
        <OptionFace option={option} />
      </button>
    </li>
  );

  return (
    <div className="rm">
      <nav className="rm-list rm-menu" aria-label={menu.title}>
        <header>
          {menu.back && <IconButton label={menu.back} icon={<Chevron back />} onClick={() => answer('back')} />}
          <h2>{menu.title}</h2>
        </header>
        {menu.options.length >= FIND_FROM && (
          <TextField
            className="rm-menu__find"
            label={ui.shell.keys.search}
            placeholder={ui.shell.keys.search}
            hideLabel
            autoFocus
            autoComplete="off"
            spellCheck={false}
            value={find}
            onChange={event => setFind(event.target.value)}
          />
        )}
        <ul ref={list} className="rm-scroll">
          {shown.filter(({ option }) => !option.action).map(row)}
        </ul>
        {shown.some(({ option }) => option.action) && (
          <ul className="rm-menu__actions">{shown.filter(({ option }) => option.action).map(row)}</ul>
        )}
        <footer>
          <KeyBar
            items={[
              ...(menu.back ? [{ keys: ['⌫'], label: menu.back }] : []),
              { keys: ['Esc'], label: thumbnails.close },
            ]}
          />
        </footer>
      </nav>
    </div>
  );
}
