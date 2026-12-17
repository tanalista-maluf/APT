// Replica em Skia (ColorMatrix) o mesmo pipeline do webapp (ctx.filter =
// brightness() contrast() saturate() [grayscale()] [hue-rotate()]), pra gerar
// o mesmo resultado visual na composição final do Story. Fórmulas conferidas
// contra o spec de CSS Filter Effects (W3C) e testadas isoladamente.

export type PhotoFilterDef = {
  label: string;
  group: string | null;
  brightness?: number;
  contrast?: number;
  saturate?: number;
  temperature?: number;
  tint?: { r: number; g: number; b: number; a?: number } | null;
  vignette?: number;
  grayscale?: number;
};

export const PHOTO_FILTERS: Record<string, PhotoFilterDef> = {
  none: { label: "Original", group: null },

  "30s-kraft": { label: "Kraft", group: "30ºS", brightness: 1.02, contrast: 1.08, saturate: 0.82, temperature: 24, tint: { r: 60, g: 30, b: 10, a: 0.06 }, vignette: 0.12, grayscale: 0 },
  "30s-ink": { label: "Ink", group: "30ºS", brightness: 0.92, contrast: 1.25, saturate: 0.75, temperature: 8, tint: { r: 17, g: 17, b: 17, a: 0.08 }, vignette: 0.18, grayscale: 0 },
  "30s-stamp": { label: "Stamp", group: "30ºS", brightness: 1.05, contrast: 1.15, saturate: 0.88, temperature: 18, tint: { r: 50, g: 25, b: 5, a: 0.05 }, vignette: 0.08, grayscale: 0 },
  "30s-golden": { label: "Golden", group: "30ºS", brightness: 1.08, contrast: 1.05, saturate: 0.9, temperature: 32, tint: { r: 242, g: 201, b: 76, a: 0.04 }, vignette: 0.06, grayscale: 0 },
  "30s-mono": { label: "Mono", group: "30ºS", brightness: 1.05, contrast: 1.2, saturate: 0, temperature: 6, tint: { r: 60, g: 40, b: 20, a: 0.06 }, vignette: 0.1, grayscale: 1 },

  "fab-four-red": { label: "Red", group: "Fab Four", brightness: 1.03, contrast: 1.18, saturate: 1.25, temperature: 12, tint: { r: 231, g: 76, b: 60, a: 0.05 }, vignette: 0.1, grayscale: 0 },
  "fab-four-vivid": { label: "Vivid", group: "Fab Four", brightness: 1.06, contrast: 1.12, saturate: 1.35, temperature: 6, tint: { r: 50, g: 10, b: 30, a: 0.04 }, vignette: 0.05, grayscale: 0 },
  "fab-four-warm": { label: "Warm", group: "Fab Four", brightness: 1.04, contrast: 1.1, saturate: 1.15, temperature: 20, tint: { r: 180, g: 50, b: 30, a: 0.04 }, vignette: 0.08, grayscale: 0 },

  "nordic-frost": { label: "Frost", group: "Nordic", brightness: 1.06, contrast: 1.05, saturate: 0.85, temperature: -18, tint: { r: 10, g: 30, b: 60, a: 0.05 }, vignette: 0.06, grayscale: 0 },
  "nordic-aurora": { label: "Aurora", group: "Nordic", brightness: 0.95, contrast: 1.15, saturate: 1.2, temperature: -12, tint: { r: 20, g: 60, b: 40, a: 0.05 }, vignette: 0.12, grayscale: 0 },
  "nordic-midnight": { label: "Midnight", group: "Nordic", brightness: 0.88, contrast: 1.22, saturate: 0.9, temperature: -22, tint: { r: 15, g: 20, b: 50, a: 0.07 }, vignette: 0.18, grayscale: 0 },

  "lapland-snow": { label: "Snow", group: "Lapland", brightness: 1.12, contrast: 0.95, saturate: 0.78, temperature: -8, tint: { r: 200, g: 210, b: 220, a: 0.04 }, vignette: 0.04, grayscale: 0 },
  "lapland-cabin": { label: "Cabin", group: "Lapland", brightness: 1.04, contrast: 1.1, saturate: 0.88, temperature: 28, tint: { r: 80, g: 40, b: 15, a: 0.06 }, vignette: 0.14, grayscale: 0 },
  "lapland-birch": { label: "Birch", group: "Lapland", brightness: 1.08, contrast: 1.02, saturate: 0.82, temperature: 4, tint: { r: 40, g: 50, b: 30, a: 0.04 }, vignette: 0.06, grayscale: 0 },

  "highlands-moss": { label: "Moss", group: "Highlands", brightness: 0.98, contrast: 1.08, saturate: 0.92, temperature: -4, tint: { r: 20, g: 50, b: 15, a: 0.06 }, vignette: 0.1, grayscale: 0 },
  "highlands-mist": { label: "Mist", group: "Highlands", brightness: 1.1, contrast: 0.9, saturate: 0.75, temperature: -6, tint: { r: 30, g: 35, b: 45, a: 0.05 }, vignette: 0.08, grayscale: 0 },
  "highlands-stone": { label: "Stone", group: "Highlands", brightness: 0.95, contrast: 1.18, saturate: 0.8, temperature: 2, tint: { r: 40, g: 35, b: 30, a: 0.06 }, vignette: 0.14, grayscale: 0 },

  "med-terracota": { label: "Terracota", group: "Mediterranean", brightness: 1.05, contrast: 1.1, saturate: 1.05, temperature: 22, tint: { r: 180, g: 80, b: 40, a: 0.04 }, vignette: 0.06, grayscale: 0 },
  "med-azur": { label: "Azur", group: "Mediterranean", brightness: 1.08, contrast: 1.05, saturate: 1.12, temperature: -6, tint: { r: 20, g: 50, b: 80, a: 0.04 }, vignette: 0.04, grayscale: 0 },
  "med-sunset": { label: "Sunset", group: "Mediterranean", brightness: 1.1, contrast: 1.08, saturate: 1.08, temperature: 35, tint: { r: 200, g: 100, b: 40, a: 0.04 }, vignette: 0.08, grayscale: 0 },

  "desert-dune": { label: "Dune", group: "Desert", brightness: 1.08, contrast: 1.05, saturate: 0.85, temperature: 30, tint: { r: 200, g: 160, b: 80, a: 0.05 }, vignette: 0.06, grayscale: 0 },
  "desert-oasis": { label: "Oasis", group: "Desert", brightness: 1.02, contrast: 1.12, saturate: 1.1, temperature: 18, tint: { r: 50, g: 40, b: 10, a: 0.04 }, vignette: 0.08, grayscale: 0 },

  "patagonia-ice": { label: "Ice", group: "Patagonia", brightness: 1.04, contrast: 1.2, saturate: 0.92, temperature: -14, tint: { r: 15, g: 40, b: 60, a: 0.05 }, vignette: 0.1, grayscale: 0 },
  "patagonia-wind": { label: "Wind", group: "Patagonia", brightness: 0.96, contrast: 1.25, saturate: 1.05, temperature: -4, tint: null, vignette: 0.14, grayscale: 0 },

  "tropical-jungle": { label: "Jungle", group: "Tropical", brightness: 0.98, contrast: 1.1, saturate: 1.28, temperature: 8, tint: { r: 10, g: 60, b: 20, a: 0.04 }, vignette: 0.08, grayscale: 0 },
  "tropical-beach": { label: "Beach", group: "Tropical", brightness: 1.1, contrast: 1.02, saturate: 1.15, temperature: 14, tint: { r: 40, g: 180, b: 200, a: 0.03 }, vignette: 0.04, grayscale: 0 },

  "film-kodak": { label: "Kodak", group: "Film", brightness: 1.04, contrast: 1.08, saturate: 1.1, temperature: 16, tint: { r: 255, g: 200, b: 50, a: 0.03 }, vignette: 0.1, grayscale: 0 },
  "film-fuji": { label: "Fuji", group: "Film", brightness: 1.02, contrast: 1.06, saturate: 1.05, temperature: -8, tint: { r: 30, g: 80, b: 60, a: 0.03 }, vignette: 0.08, grayscale: 0 },
  "film-portra": { label: "Portra", group: "Film", brightness: 1.06, contrast: 0.95, saturate: 0.9, temperature: 12, tint: { r: 60, g: 40, b: 30, a: 0.04 }, vignette: 0.06, grayscale: 0 },
};

type Mat = number[];

function scaleMatrix(r: number, g: number, b: number, a = 1): Mat {
  return [r, 0, 0, 0, 0, 0, g, 0, 0, 0, 0, 0, b, 0, 0, 0, 0, 0, a, 0];
}

function contrastMatrix(c: number): Mat {
  const t = 0.5 * (1 - c);
  return [c, 0, 0, 0, t, 0, c, 0, 0, t, 0, 0, c, 0, t, 0, 0, 0, 1, 0];
}

function saturateMatrix(s: number): Mat {
  const lr = 0.213;
  const lg = 0.715;
  const lb = 0.072;
  return [
    lr + (1 - lr) * s, lg - lg * s, lb - lb * s, 0, 0,
    lr - lr * s, lg + (1 - lg) * s, lb - lb * s, 0, 0,
    lr - lr * s, lg - lg * s, lb + (1 - lb) * s, 0, 0,
    0, 0, 0, 1, 0,
  ];
}

function hueRotateMatrix(deg: number): Mat {
  const a = (deg * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [
    0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0, 0,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0, 0,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0, 0,
    0, 0, 0, 1, 0,
  ];
}

/** Compõe `after` depois de `before`: result(x) == after(before(x)). */
function compose(after: Mat, before: Mat): Mat {
  const L = (m: Mat, r: number, c: number) => m[r * 5 + c];
  const T = (m: Mat, r: number) => m[r * 5 + 4];
  const out = new Array(20).fill(0);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += L(after, r, k) * L(before, k, c);
      out[r * 5 + c] = sum;
    }
    let t = 0;
    for (let k = 0; k < 4; k++) t += L(after, r, k) * T(before, k);
    t += T(after, r);
    out[r * 5 + 4] = t;
  }
  return out;
}

export const IDENTITY_MATRIX: Mat = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];

/** Mesma lógica de `renderStoryFinalCanvas` no webapp: brightness → contrast → saturate/grayscale → hue-rotate(temperatura), todos escalados pela intensidade (0-1). */
export function buildFilterMatrix(filter: PhotoFilterDef | null, intensity: number): Mat {
  if (!filter) return IDENTITY_MATRIX;

  const b = 1 + ((filter.brightness ?? 1) - 1) * intensity;
  const co = 1 + ((filter.contrast ?? 1) - 1) * intensity;
  const s = filter.grayscale ? 1 - intensity : 1 + ((filter.saturate ?? 1) - 1) * intensity;

  let matrix = scaleMatrix(b, b, b, 1);
  matrix = compose(contrastMatrix(co), matrix);
  matrix = compose(saturateMatrix(s), matrix);
  if (filter.temperature) {
    matrix = compose(hueRotateMatrix(filter.temperature * 0.5 * intensity), matrix);
  }
  return matrix;
}

export function tintRgba(filter: PhotoFilterDef | null, intensity: number): string | null {
  if (!filter?.tint) return null;
  const { r, g, b, a = 0.05 } = filter.tint;
  return `rgba(${r},${g},${b},${a * intensity})`;
}

export function vignetteAlpha(filter: PhotoFilterDef | null, intensity: number): number {
  if (!filter?.vignette) return 0;
  return filter.vignette * intensity;
}

export const FILTER_GROUPS = (() => {
  const groups = new Map<string, { key: string; label: string }[]>();
  for (const [key, def] of Object.entries(PHOTO_FILTERS)) {
    if (!def.group) continue;
    const list = groups.get(def.group) ?? [];
    list.push({ key, label: def.label });
    groups.set(def.group, list);
  }
  return Array.from(groups.entries()).map(([group, items]) => ({ group, items }));
})();
