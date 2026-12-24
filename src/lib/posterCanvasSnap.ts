export interface PosterCanvasRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PosterCanvasSnap {
  dx: number;
  dy: number;
  vertical?: number;
  horizontal?: number;
}

/** Compare edges and center lines in world coordinates. The caller converts the
 * screen-pixel tolerance to world units so snapping feels consistent at any zoom. */
export function snapPosterCanvasMovement(
  moving: readonly PosterCanvasRect[],
  fixed: readonly PosterCanvasRect[],
  dx: number,
  dy: number,
  tolerance: number
): PosterCanvasSnap {
  let x: { distance: number; line: number } | undefined;
  let y: { distance: number; line: number } | undefined;
  for (const source of moving) {
    const sourceX = [source.x + dx, source.x + dx + source.width / 2, source.x + dx + source.width];
    const sourceY = [source.y + dy, source.y + dy + source.height / 2, source.y + dy + source.height];
    for (const target of fixed) {
      const targetX = [target.x, target.x + target.width / 2, target.x + target.width];
      const targetY = [target.y, target.y + target.height / 2, target.y + target.height];
      for (const anchor of sourceX) for (const line of targetX) {
        const distance = line - anchor;
        if (Math.abs(distance) <= tolerance && (!x || Math.abs(distance) < Math.abs(x.distance))) {
          x = { distance, line };
        }
      }
      for (const anchor of sourceY) for (const line of targetY) {
        const distance = line - anchor;
        if (Math.abs(distance) <= tolerance && (!y || Math.abs(distance) < Math.abs(y.distance))) {
          y = { distance, line };
        }
      }
    }
  }
  return { dx: dx + (x?.distance ?? 0), dy: dy + (y?.distance ?? 0), vertical: x?.line, horizontal: y?.line };
}
