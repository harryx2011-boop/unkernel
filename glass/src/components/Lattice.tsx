import type { CSSProperties } from "react";

/** The 3x3 lattice: nine cells lit in a diagonal wave while Claude thinks. */
export function Lattice() {
  return (
    <span className="lattice" aria-hidden>
      {[0, 1, 2, 1, 2, 3, 2, 3, 4].map((d, i) => (
        <i key={i} style={{ "--d": d } as CSSProperties} />
      ))}
    </span>
  );
}
