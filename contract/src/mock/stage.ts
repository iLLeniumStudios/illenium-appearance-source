// What the game draws for the page: the ped's place on the screen (feature viewShift) and the stand-ins beside it
// (feature outfitFigures). With a backdrop (MockNuiOptions.scene) its stand-in ped moves and gets neighbours.
import type { OutfitFiguresRequest, OutfitFiguresResponse } from "../api2";

/** Distance between two figures and where their feet are, on a 1080-high screen */
const APART = 316;
const FEET = 0.945;

export interface MockStage {
  setView(shift: number): void;
  showFigures(request: OutfitFiguresRequest): OutfitFiguresResponse;
}

export function mockStage(): MockStage {
  let shift = 0;
  let shown: OutfitFiguresRequest["figures"] = [];

  const shareOf = (place: number) => 0.5 + shift + (place * APART * (window.innerHeight / 1080)) / window.innerWidth;
  const draw = () => {
    const peds = [...document.querySelectorAll<HTMLElement>("#mock-scene .mock-ped:not([data-figure])")];
    document.querySelectorAll("#mock-scene [data-figure]").forEach((figure) => figure.remove());
    for (const ped of peds) {
      ped.style.left = `${shareOf(0) * 100}%`;
      for (const { place } of shown) {
        const figure = ped.cloneNode(true) as HTMLElement;
        figure.dataset.figure = String(place);
        figure.style.left = `${shareOf(place) * 100}%`;
        figure.style.opacity = "0.75";
        ped.after(figure);
      }
    }
  };

  return {
    setView(next) {
      shift = next;
      draw();
    },
    showFigures({ figures }) {
      shown = figures;
      draw();
      return { figures: figures.map(({ place }) => ({ place, x: shareOf(place), y: FEET })) };
    },
  };
}
