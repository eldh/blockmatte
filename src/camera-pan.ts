export interface PanBounds {
  min: number;
  max: number;
  hardMin: number;
  hardMax: number;
}

/** Character visibility wins over terrain edges, including after a viewport resize. */
export function setPanBounds(out: PanBounds, min: number, max: number, terrainMin: number, terrainMax: number, band: number): void {
  if (max < min) min = max = (min + max) / 2;
  band = Math.min(band, (max - min) / 2);
  out.min = Math.max(min + band, Math.min(max - band, terrainMin));
  out.max = Math.max(out.min, Math.min(max - band, terrainMax));
  out.hardMin = Math.max(min, out.min - band);
  out.hardMax = Math.min(max, out.max + band);
}

/** Diminishing drag response, asymptotically bounded inside the visible-character limits. */
export function rubberPan(value: number, bounds: PanBounds): number {
  if (value < bounds.min) {
    const band = bounds.min - bounds.hardMin;
    return bounds.min - band + band / (1 + (bounds.min - value) / (band || 1));
  }
  if (value > bounds.max) {
    const band = bounds.hardMax - bounds.max;
    return bounds.max + band - band / (1 + (value - bounds.max) / (band || 1));
  }
  return value;
}
