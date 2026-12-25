/** Where the free space beside the body list and the camera begins (pixels of the 1080-high screen) */
export const FREE_LEFT = 440;
/** Free edge on the right */
export const EDGE = 48;
/** Everything on the right is this high: 48 px stay free above and below */
export const HEIGHT = 984;

/** Width of the picture wall and the wardrobe */
export const panelWidth = (width: number): number => Math.max(520, Math.min(1180, width * 0.47));
