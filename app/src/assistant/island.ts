/** Geometry for the black "island" pill that wraps the phone's top camera cutout (all values in dp). */

export type Rect = { x: number; y: number; width: number; height: number };
export type IslandFrame = Rect & { anchored: boolean };

const MIN_W = 112;
const MIN_H = 34;
const DEFAULT_TOP = 10;
const TOP_ZONE = 80; // only cutouts starting this close to the top edge count
const EDGE = 8;

export function islandFrame(cutouts: Rect[], screenWidth: number): IslandFrame {
  const top = cutouts.filter((r) => r.y < TOP_ZONE).sort((a, b) => a.y - b.y)[0];
  if (!top) return { x: (screenWidth - MIN_W) / 2, y: DEFAULT_TOP, width: MIN_W, height: MIN_H, anchored: false };
  // The lens sits at the bottom of a teardrop/notch, so centre on it rather than on the whole rect.
  const lens = Math.min(top.width, top.height);
  const centreY = top.y + top.height - lens / 2;
  const height = Math.max(MIN_H, lens + 12);
  const width = Math.max(MIN_W, top.width + 48);
  const x = Math.min(Math.max(top.x + top.width / 2 - width / 2, EDGE), screenWidth - width - EDGE);
  const y = Math.max(6, centreY - height / 2);
  return { x, y, width, height, anchored: true };
}

/** Top coordinate for content placed `gap` dp under `frame`. */
export function below(frame: Rect, gap: number): number {
  return frame.y + frame.height + gap;
}
