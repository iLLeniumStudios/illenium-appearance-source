/** Where the free space beside the body list and the camera begins (the page's pixels) */
export const FREE_LEFT = 440;
/** Free edge on the right */
export const EDGE = 48;
/** Everything on the right is this high: 48 px stay free above and below, more with a smaller interface */
export const panelHeight = (height: number): number => Math.min(984, height - 2 * EDGE);

/** Narrowest free space the character stands in */
const STAND = 200;

/** Width of the picture wall and the wardrobe: a smaller interface makes them smaller too, not fuller */
export const panelWidth = (width: number, scale: number): number =>
  Math.min(Math.max(520, Math.min(1180, width * Math.min(1, scale) * 0.47)), width - FREE_LEFT - EDGE - STAND);
