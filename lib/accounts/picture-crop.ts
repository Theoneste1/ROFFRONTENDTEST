/**
 * Positioning a profile picture before it is uploaded (owner 2026-12-27: "allow them to position the picture to make it
 * fit"). Pure maths, unit-tested in tests/picture-crop.test.mjs; the dialog is app/components/account/PicturePositioner.tsx.
 *
 * The picture is shown in a square frame of `view` pixels (the round avatar is drawn inside it). At zoom 1 the picture
 * just covers the frame (its shorter side fills it); zoom enlarges it up to MAX_ZOOM. The offset moves the picture's
 * centre away from the frame's centre and is always kept so the picture covers the whole frame (no empty corners).
 */

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
/** The size of the uploaded square picture, in pixels (well under the 2 MB limit as a JPEG). */
export const OUTPUT_SIZE = 640;
/** The largest original a person may choose to position (the positioned picture is small; the 2 MB rule applies to it). */
export const MAX_ORIGINAL_BYTES = 25 * 1024 * 1024;

export interface Placement {
  zoom: number;
  /** The picture's centre minus the frame's centre, in frame pixels. */
  x: number;
  y: number;
}

export const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number.isFinite(z) ? z : MIN_ZOOM));

/** Frame pixels per picture pixel. */
export function scaleOf(width: number, height: number, view: number, zoom: number): number {
  return (view / Math.min(width, height)) * clampZoom(zoom);
}

/** The placement with the zoom kept in range and the offset kept so the picture covers the frame. */
export function clampPlacement(width: number, height: number, view: number, p: Placement): Placement {
  const zoom = clampZoom(p.zoom);
  const s = scaleOf(width, height, view, zoom);
  const maxX = Math.max(0, (width * s - view) / 2);
  const maxY = Math.max(0, (height * s - view) / 2);
  const clamp = (v: number, m: number) => (Number.isFinite(v) ? Math.min(m, Math.max(-m, v)) : 0) || 0;
  return { zoom, x: clamp(p.x, maxX), y: clamp(p.y, maxY) };
}

/** Change the zoom keeping the frame's centre on the same point of the picture. */
export function zoomTo(width: number, height: number, view: number, p: Placement, zoom: number): Placement {
  const from = clampPlacement(width, height, view, p);
  const z = clampZoom(zoom);
  const k = z / from.zoom;
  return clampPlacement(width, height, view, { zoom: z, x: from.x * k, y: from.y * k });
}

/** The square of the original picture that the frame shows: [sx, sy, size] in picture pixels. */
export function sourceSquare(width: number, height: number, view: number, p: Placement): { sx: number; sy: number; size: number } {
  const c = clampPlacement(width, height, view, p);
  const s = scaleOf(width, height, view, c.zoom);
  const left = view / 2 - (width * s) / 2 + c.x;
  const top = view / 2 - (height * s) / 2 + c.y;
  return { sx: -left / s + 0, sy: -top / s + 0, size: view / s }; // + 0: never -0
}

/** "photo.png" → "photo.jpg" (the positioned picture is saved as a JPEG). */
export function positionedName(name: string): string {
  const dot = name.lastIndexOf(".");
  const base = (dot >= 0 ? name.slice(0, dot) : name).trim() || "profile-picture";
  return `${base}.jpg`;
}

/**
 * A reason a chosen file cannot be positioned (then it is refused with this text), or null. The type rule is the
 * upload's (JPEG, PNG or WebP); the size may be up to MAX_ORIGINAL_BYTES, since the positioned picture is small.
 */
export function positionProblem(file: { name: string; type: string; size: number } | null | undefined): string | null {
  if (!file) return "Choose a picture.";
  const name = file.name.toLowerCase();
  const typeOk = ["image/jpeg", "image/png", "image/webp"].includes(file.type) || (!file.type && [".jpg", ".jpeg", ".png", ".webp"].some((e) => name.endsWith(e)));
  if (!typeOk) return "Use a JPEG, PNG or WebP picture.";
  if (file.size === 0) return "That file is empty.";
  if (file.size > MAX_ORIGINAL_BYTES) return "The picture must be 25 MB or smaller.";
  return null;
}
