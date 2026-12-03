import { useEffect, useRef } from "react";

/** Runs from a quiet dot up to a dense glyph; the gradient is the glyph
 *  density and the hue, not a separate overlay. */
const RAMP = "·:-=+*#%@";
const CELL_W = 9;
const CELL_H = 15;
// A text field does not need a full retina buffer; 1.5 keeps the glyphs clean
// at about a third of the memory of a 2x canvas.
const MAX_DPR = 1.5;

/** Deterministic value noise: the field is stable across redraws and reloads,
 *  so the page never looks like it is boiling. */
const hash = (x: number, y: number) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const smooth = (t: number) => t * t * (3 - 2 * t);

function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}

export function AsciiBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let frame = 0;
    let live = true;

    const draw = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;

      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.ceil(width * dpr);
      canvas.height = Math.ceil(height * dpr);

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.font = `12px "Geist Mono Variable", ui-monospace, SFMono-Regular, monospace`;
      ctx.textBaseline = "top";

      const cols = Math.ceil(width / CELL_W);
      const rows = Math.ceil(height / CELL_H);
      for (let row = 0; row < rows; row++) {
        const y = row / rows;
        for (let col = 0; col < cols; col++) {
          const x = col / cols;
          // Three octaves, stretched wide so the dither reads as a field.
          const n =
            noise(x * 7.5, y * 11 + 3) * 0.56 + noise(x * 15, y * 22 + 9) * 0.28 + noise(x * 31, y * 44 + 17) * 0.16;
          // A soft violet light behind the headline; it fades to the edges.
          const glow = Math.max(0, 1 - Math.hypot((x - 0.5) * 1.15, (y - 0.34) * 1.5) / 0.95);
          const v = Math.min(1, Math.max(0, n * 0.7 + glow * glow * 0.62 - 0.12));
          if (v < 0.09) continue;

          const ch = RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))];
          // Violet at the top edge, magenta toward the bottom right.
          const hue = 264 + x * 34 + (1 - y) * 8;
          ctx.fillStyle = `hsla(${hue}, 82%, ${18 + v * 48}%, ${0.14 + v * 0.62})`;
          ctx.fillText(ch, col * CELL_W, row * CELL_H);
        }
      }
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };

    const observer = new ResizeObserver(schedule);
    observer.observe(canvas);
    schedule();
    // The first paint can happen before Geist Mono is ready; repaint on it.
    void document.fonts?.ready.then(() => {
      if (live) schedule();
    });

    return () => {
      live = false;
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="start-ascii" />;
}
