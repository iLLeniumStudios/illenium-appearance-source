import type { ReactNode } from 'react';
import type { Section } from '../sections';
import { SlotPane } from './SlotPane';
import { HeritagePane } from './HeritagePane';
import { FacePane } from './FacePane';
import { HairPane } from './HairPane';
import { OverlayPane } from './OverlayPane';
import { ModelPane } from './ModelPane';
import { OutfitsPane } from './OutfitsPane';
import { ZonePane } from './ZonePane';

/** The open section's editor */
export function Pane({ section }: { section: Section }) {
  switch (section.kind) {
    case 'slot':
      return section.slot ? <SlotPane section={section} slot={section.slot} /> : null;
    case 'heritage':
      return <HeritagePane section={section} />;
    case 'face':
      return <FacePane section={section} />;
    case 'hair':
      return <HairPane section={section} />;
    case 'facialHair':
    case 'skin':
    case 'makeup':
      return <OverlayPane section={section} kind={section.kind} />;
    case 'model':
      return <ModelPane section={section} />;
    case 'outfits':
      return <OutfitsPane section={section} />;
    case 'zone':
      return section.zone ? <ZonePane section={section} zone={section.zone} /> : null;
  }
}

interface PaneFrameProps {
  section: Section;
  /** Under the title: counts, the selected piece */
  meta?: ReactNode;
  /** Buttons at the right of the title */
  actions?: ReactNode;
  children: ReactNode;
  /** The body scrolls itself (grids keep their own scroller) */
  fixed?: boolean;
}

/** Title row and body of a pane */
export function PaneFrame({ section, meta, actions, children, fixed = false }: PaneFrameProps) {
  return (
    <section className="ap-pane" aria-label={section.label}>
      <header className="ap-pane__head">
        <div className="ap-pane__titles">
          <h2 className="ap-pane__title">{section.label}</h2>
          {meta && <p className="ap-pane__meta">{meta}</p>}
        </div>
        {actions && <div className="ap-pane__actions">{actions}</div>}
      </header>
      <div className={fixed ? 'ap-pane__body ap-pane__body--fixed' : 'ap-pane__body'}>{children}</div>
    </section>
  );
}
