import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { cx, documentZoom } from '@illume';
import { reducedMotion, stageX } from './hooks';
import { FREE_LEFT } from './layout';

/** Width of one piece on the tape */
const STEP = 36;
/** Free space beside the thin line for the whole length */
const TAPE_MARGIN = 60;
/** The tape comes out beside the body list, under the camera column; beside that one on a screen too low for both */
const TAPE_FROM = 380;
const BOTH_FIT = 900;
/** Its controls start here */
const TAPE_LEFT = 400;
/** Below this many pieces everything is within reach: no line for the whole length */
const LONG = 40;

interface TapeProps {
  list: readonly number[];
  /** Position in `list`; -1: nothing, the metal end of the tape */
  index: number;
  /** -1 when the part can be left bare, else 0 */
  first: number;
  onIndex: (index: number) => void;
  pins: ReadonlySet<number>;
  owned: ReadonlySet<number> | undefined;
  /** Staff mode: pieces the store does not sell */
  hidden: ReadonlySet<number> | undefined;
  /** The piece the visit started with */
  initial: number;
  /** The screen, in the page's pixels */
  width: number;
  height: number;
  label: string;
  describe: (value: number) => string;
  children?: ReactNode;
}

interface Motion {
  at: number;
  target: number;
  speed: number;
  drag: { x: number; moved: number; time: number } | null;
  frame: number;
  said: number;
}

const resting = (index: number): Motion => ({ at: index, target: index, speed: 0, drag: null, frame: 0, said: index });

/**
 * A tailor's tape: every piece of the part is one mark. Drag it, throw it, turn the wheel, or use the thin line below it
 * for the whole length. It draws only what is on the screen and rests when it stands still.
 */
export function Tape({
  list,
  index,
  first,
  onIndex,
  pins,
  owned,
  hidden,
  initial,
  width,
  height,
  label,
  describe,
  children,
}: TapeProps) {
  const last = list.length - 1;
  const tapeFrom = height < BOTH_FIT ? FREE_LEFT : TAPE_FROM;
  const half = Math.ceil(width / 2 / STEP);
  const lineWidth = width - TAPE_LEFT - TAPE_MARGIN;
  const strip = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLElement>(null);
  const [from, setFrom] = useState(index);
  const motion = useRef<Motion>(resting(index));
  const latest = useRef(onIndex);
  useLayoutEffect(() => {
    latest.current = onIndex;
  });

  const draw = useCallback(() => {
    const { at } = motion.current;
    if (strip.current) strip.current.style.transform = `translate3d(${-at * STEP}px, 0, 0)`;
    if (thumb.current)
      thumb.current.style.transform = `translate3d(${last > 0 ? (Math.max(0, at) / last) * lineWidth : 0}px, 0, 0)`;
    setFrom(Math.round(at / 8) * 8);
  }, [last, lineWidth]);

  const say = useCallback(() => {
    const now = Math.max(first, Math.min(last, Math.round(motion.current.at)));
    if (now === motion.current.said) return;
    motion.current.said = now;
    latest.current(now);
  }, [first, last]);

  const wake = useCallback(() => {
    const step = () => {
      const state = motion.current;
      state.frame = 0;
      if (state.drag) return;
      if (Math.abs(state.speed) > 0.05) {
        state.at = Math.max(first, Math.min(last, state.at + state.speed));
        state.speed *= 0.94;
        state.target = Math.round(state.at);
        if (state.at <= first || state.at >= last) state.speed = 0;
        say();
      } else {
        state.speed = 0;
        const left = state.target - state.at;
        if (Math.abs(left) < 0.004 || reducedMotion()) {
          state.at = state.target;
          draw();
          return;
        }
        state.at += left * 0.26;
      }
      draw();
      state.frame = requestAnimationFrame(step);
    };
    if (!motion.current.frame) motion.current.frame = requestAnimationFrame(step);
  }, [draw, first, last, say]);

  // Another list is another tape: it starts where its piece is, without a ride along the old one
  const start = useRef(index);
  useLayoutEffect(() => {
    start.current = index;
  });
  useLayoutEffect(() => {
    motion.current = resting(start.current);
    draw();
    return () => cancelAnimationFrame(motion.current.frame);
  }, [list, draw]);

  useEffect(() => {
    const state = motion.current;
    if (index === state.said) return;
    state.said = index;
    state.target = index;
    state.speed = 0;
    wake();
  }, [index, wake]);

  const down = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    motion.current.speed = 0;
    motion.current.drag = { x: event.clientX, moved: 0, time: event.timeStamp };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const state = motion.current;
    if (!state.drag || last < 0) return;
    const by = (state.drag.x - event.clientX) / documentZoom() / STEP;
    const ms = Math.max(1, event.timeStamp - state.drag.time);
    state.speed = state.speed * 0.6 + ((by * 16) / ms) * 0.4;
    state.drag = { x: event.clientX, moved: state.drag.moved + Math.abs(by), time: event.timeStamp };
    state.at = Math.max(first, Math.min(last, state.at + by));
    state.target = Math.round(state.at);
    draw();
    say();
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const state = motion.current;
    const { drag } = state;
    state.drag = null;
    if (!drag || last < 0) return;
    if (drag.moved < 0.12) {
      // A click: that mark
      const to = Math.round(state.at + (stageX(event) - width / 2) / STEP);
      state.speed = 0;
      if (to >= first && to <= last) latest.current(to);
    } else if (event.timeStamp - drag.time > 80) state.speed = 0;
    wake();
  };
  const jump = (event: PointerEvent<HTMLDivElement>) => {
    if (event.type === 'pointerdown') event.currentTarget.setPointerCapture(event.pointerId);
    else if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    latest.current(Math.max(0, Math.min(last, Math.round(((stageX(event) - TAPE_LEFT) / lineWidth) * last))));
  };

  const marks = useMemo(() => {
    const shown: ReactNode[] = [];
    for (let i = Math.max(0, from - half - 10); i <= Math.min(last, from + half + 10); i++) {
      const value = list[i];
      shown.push(
        <span
          key={value}
          className={cx(
            'rm-mark',
            // A filtered tape can put two tens side by side: only the first gets the wide figure
            value % 10 === 0 && !(i > 0 && list[i - 1] % 10 === 0) && 'is-ten',
            value === initial && 'is-worn',
            owned?.has(value) && 'is-owned',
            hidden?.has(value) && 'is-hidden',
          )}
          style={{ left: i * STEP }}
        >
          {value}
          {pins.has(value) && <i className="rm-pinhead" />}
        </span>,
      );
    }
    return shown;
  }, [from, half, last, list, pins, owned, hidden, initial]);

  return (
    <div className="rm-tape">
      <div
        className="rm-tape__cloth"
        style={{ left: tapeFrom }}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={first}
        aria-valuemax={last}
        aria-valuenow={index}
        aria-valuetext={describe(index < 0 ? -1 : list[index])}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={event =>
          last >= 0 &&
          latest.current(
            Math.max(
              first,
              Math.min(last, motion.current.said + Math.sign(event.deltaY || event.deltaX) * (event.shiftKey ? 10 : 1)),
            ),
          )
        }
      >
        <div className="rm-tape__strip" style={{ left: width / 2 - tapeFrom }} ref={strip}>
          {last >= 0 && (
            <>
              <i className="rm-tape__band" style={{ left: -STEP / 2, width: list.length * STEP }} />
              <i className="rm-tape__end" style={{ left: -STEP * 1.5 }} />
              <i className="rm-tape__end" style={{ left: last * STEP + STEP / 2 }} />
            </>
          )}
          {marks}
        </div>
        {last >= 0 && <i className="rm-tape__line" style={{ left: width / 2 - tapeFrom }} />}
      </div>
      {children}
      {last > LONG && (
        <div
          className="rm-tape__whole"
          style={{ left: TAPE_LEFT, width: lineWidth }}
          onPointerDown={jump}
          onPointerMove={jump}
          role="presentation"
        >
          {[...pins].map(pin => {
            const at = list.indexOf(pin);
            return at < 0 ? null : <i key={pin} className="rm-tape__dot" style={{ left: `${(at / last) * 100}%` }} />;
          })}
          <i className="rm-tape__thumb" ref={thumb} />
        </div>
      )}
    </div>
  );
}
