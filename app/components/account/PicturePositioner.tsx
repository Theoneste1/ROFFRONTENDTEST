"use client";

/**
 * "Position your picture" (owner 2026-12-27: "when someone is uploading the profile, allow them to position the picture
 * to make it fit"): after a picture is chosen — on My Profile and on the registration forms — it opens here inside the
 * round frame the avatar uses. Drag it (mouse, finger or pen) or use the arrow keys to move it, the slider, + / − or the
 * mouse wheel to zoom, then "Use this picture": the square shown in the frame is saved as a JPEG (OUTPUT_SIZE pixels) and
 * that file is what gets uploaded. The maths is in lib/accounts/picture-crop.ts.
 *
 * Drawn on a canvas, so no style attributes are needed (the Content Security Policy blocks them).
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type WheelEvent } from "react";
import { Minus, Move, Plus, RotateCcw } from "lucide-react";
import { Modal, btnPrimary, btnSecondary } from "@/app/admin/components/adminUi";
import { Alert } from "@/app/components/ui/feedback";
import { MAX_ZOOM, MIN_ZOOM, OUTPUT_SIZE, clampPlacement, positionedName, sourceSquare, zoomTo, type Placement } from "@/lib/accounts/picture-crop";

/** The frame's size in CSS pixels (the canvas is w-[17.5rem] h-[17.5rem] = 280 px). */
const VIEW = 280;
const CENTRED: Placement = { zoom: 1, x: 0, y: 0 };

export default function PicturePositioner({ file, onCancel, onDone }: { file: File; onCancel: () => void; onDone: (positioned: File) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [failed, setFailed] = useState(false);
  const [place, setPlace] = useState<Placement>(CENTRED);
  const [saving, setSaving] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; from: Placement } | null>(null);

  // Load the chosen file (the browser turns phone pictures the right way up).
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const el = new Image();
    el.onload = () => setImg(el);
    el.onerror = () => setFailed(true);
    el.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const w = img?.naturalWidth ?? 1;
  const h = img?.naturalHeight ?? 1;
  const set = (p: Placement) => setPlace(clampPlacement(w, h, VIEW, p));

  // Draw: the picture, the outside of the round frame dimmed, a white ring.
  useEffect(() => {
    const c = canvas.current;
    if (!c || !img) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = VIEW * dpr;
    c.height = VIEW * dpr;
    const g = c.getContext("2d");
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, VIEW, VIEW);
    const { sx, sy, size } = sourceSquare(w, h, VIEW, place);
    g.imageSmoothingQuality = "high";
    g.drawImage(img, sx, sy, size, size, 0, 0, VIEW, VIEW);
    g.beginPath();
    g.rect(0, 0, VIEW, VIEW);
    g.arc(VIEW / 2, VIEW / 2, VIEW / 2 - 2, 0, Math.PI * 2, true);
    g.fillStyle = "rgba(15, 23, 42, 0.55)";
    g.fill("evenodd");
    g.beginPath();
    g.arc(VIEW / 2, VIEW / 2, VIEW / 2 - 2, 0, Math.PI * 2);
    g.strokeStyle = "#ffffff";
    g.lineWidth = 2;
    g.stroke();
  }, [img, place, w, h]);

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!img) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: place };
  };
  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    // The canvas may be drawn smaller than 280 px on a narrow phone: move by frame pixels.
    const k = VIEW / (e.currentTarget.getBoundingClientRect().width || VIEW);
    set({ ...d.from, x: d.from.x + (e.clientX - d.x) * k, y: d.from.y + (e.clientY - d.y) * k });
  };
  const onPointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };
  const zoom = (z: number) => setPlace(zoomTo(w, h, VIEW, place, z));
  const onWheel = (e: WheelEvent<HTMLCanvasElement>) => {
    if (!img) return;
    zoom(place.zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1));
  };
  const onKey = (e: KeyboardEvent<HTMLCanvasElement>) => {
    const step = e.shiftKey ? 30 : 8;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      set({ ...place, x: place.x + moves[e.key][0], y: place.y + moves[e.key][1] });
    } else if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      zoom(place.zoom + 0.25);
    } else if (e.key === "-") {
      e.preventDefault();
      zoom(place.zoom - 0.25);
    }
  };

  function save() {
    if (!img) return;
    setSaving(true);
    const out = document.createElement("canvas");
    out.width = OUTPUT_SIZE;
    out.height = OUTPUT_SIZE;
    const g = out.getContext("2d");
    if (!g) {
      setSaving(false);
      setFailed(true);
      return;
    }
    // White behind a transparent PNG (a JPEG has no transparency).
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    g.imageSmoothingQuality = "high";
    const { sx, sy, size } = sourceSquare(w, h, VIEW, place);
    g.drawImage(img, sx, sy, size, size, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    out.toBlob(
      (blob) => {
        setSaving(false);
        if (!blob) {
          setFailed(true);
          return;
        }
        onDone(new File([blob], positionedName(file.name), { type: "image/jpeg", lastModified: Date.now() }));
      },
      "image/jpeg",
      0.9,
    );
  }

  const iconBtn = "inline-flex h-9 w-9 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-50";
  return (
    <Modal title="Position your picture" onClose={onCancel}>
      <div data-testid="picture-positioner">
        <p className="text-sm text-gray-600">Drag the picture to move it and use the slider to zoom, so your face fits inside the circle.</p>
        {failed ? (
          <div className="mt-4">
            <Alert tone="error">This picture could not be opened. Choose another JPEG, PNG or WebP picture.</Alert>
          </div>
        ) : (
          <>
            <div className="mt-4 flex justify-center">
              <canvas
                ref={canvas}
                className={`h-[17.5rem] w-[17.5rem] max-w-full touch-none select-none rounded-xl bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${img ? "cursor-grab active:cursor-grabbing" : ""}`}
                tabIndex={0}
                role="img"
                aria-label="Your picture inside the round frame. Use the arrow keys to move it, + and − to zoom."
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                onWheel={onWheel}
                onKeyDown={onKey}
                data-testid="picture-canvas"
              />
            </div>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-gray-600">
              <Move className="h-3.5 w-3.5" aria-hidden="true" /> {img ? "Drag to move" : "Opening your picture…"}
            </p>
            <div className="mt-3 flex items-center gap-3">
              <button type="button" className={iconBtn} onClick={() => zoom(place.zoom - 0.25)} disabled={!img || place.zoom <= MIN_ZOOM} aria-label="Zoom out">
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.01}
                value={place.zoom}
                onChange={(e) => zoom(Number(e.target.value))}
                disabled={!img}
                aria-label="Zoom"
                className="h-2 flex-1 cursor-pointer accent-brand"
                data-testid="picture-zoom"
              />
              <button type="button" className={iconBtn} onClick={() => zoom(place.zoom + 0.25)} disabled={!img || place.zoom >= MAX_ZOOM} aria-label="Zoom in">
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </>
        )}
        {/* Phones: full-width buttons, "Use this picture" on top; wider screens: one row. */}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <button type="button" className={`${btnSecondary} w-full sm:w-auto sm:!px-3`} onClick={() => setPlace(CENTRED)} disabled={!img || failed || saving} data-testid="picture-reset">
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset
          </button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button type="button" className={`${btnSecondary} w-full sm:w-auto`} onClick={onCancel} disabled={saving} data-testid="picture-cancel">
              Cancel
            </button>
            <button type="button" className={`${btnPrimary} w-full sm:w-auto`} onClick={save} disabled={!img || failed || saving} data-testid="picture-use">
              {saving ? "Saving…" : "Use this picture"}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
