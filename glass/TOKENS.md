# Tokens

Defined once in `src/index.css`. Nothing outside this set.

| Group | Values |
| --- | --- |
| Ground | `--ground` #050506, `--ground-soft` #0b0b0e, `--surface` #0f0f12, `--surface-2` #18181c |
| Lines | `--line` white 8%, `--line-strong` white 15% |
| Ink | `--ink` #f6f6f7, `--ink-muted` #a6a6ae (4.5:1 or better on glass) |
| State | `--danger` #f66d67, `--ok` #75d78d |
| Aurora | `--aurora-violet`, `--aurora-teal`: the only colour in the room |
| Glass | `--glass-tint` (26 26 32 / 0.36), `--glass-edge` white 10%, `--glass-edge-lit` white 26%, `--glass-shine` white 17%, `--glass-field` white 4.5%; blur 26 px, saturate 190%, brightness 1.18; `#liquid` / `#liquid-soft` SVG displacement in Chromium |
| Radii | control 8 px, card 12 px, panel 16 px, pill 999 px |
| Easing | `--ease-out` cubic-bezier(0.23, 1, 0.32, 1); `--ease-liquid` cubic-bezier(0.22, 0.61, 0.24, 1); 140 ms controls, 180–200 ms surfaces, 28 s aurora drift |
| Type | Geist Variable / Geist Mono Variable (`@fontsource-variable`, unkernel's own faces); sizes 11, 12, 13, 14, 16, 18 px |

## Material

Achroma is the room: a near-black ground, white ink, hairline lines, no colour
except the aurora under the floor and the state dots. Liquid is how the room is
furnished: every surface above the ground is a pane cut from it.

| Class | What it is |
| --- | --- |
| `.glass-bar` | The browser top bar: glass, hairline bottom edge, backdrop refraction |
| `.glass-panel` | Sidebar and chat rail: a full-height pane, lighter at its top edge, dark at its right |
| `.glass-card` | A floating sheet of glass: settings, Bandit, hosts, dialogs, the sign-in card |
| `.glass-drawer`, `.glass-sheet` | Overlays (phone sidebar, phone chat list) with the same rim |

The recipe, in order: a radial top-left sheen, a diagonal body gradient, a faint
wet streak, the tint; a 1 px lit rim (bright top-left, gone bottom-right); a top
inner highlight and a dark bottom inner edge; a wide soft shadow; a cold halo; and
a blurred, over-saturated backdrop. Chromium also displaces the backdrop through
an SVG turbulence map (`#liquid`), so what passes under a pane bends at its edge.
Engines that reject `url()` in `backdrop-filter` keep the blur.

Companion cuts: `.field` (inputs, frosted), `.address` (the address pill, the one
element that visibly refracts), `.tab-on` (a lit white pill), `.bubble-user`
(glass at 8%), `.glass-tile` (shortcut squares), `.press` (140 ms scale-down).

Rules:

- The terminal is solid black (`--terminal-pane` / `.terminal-pane`): text over
  glass is the one thing the material must never touch.
- One accent: the aurora. Brand marks are inked in `currentColor`.
- Motion is slow and optional: the aurora drifts, the selected tab is still, the
  lattice loader waves; `prefers-reduced-motion` turns all of it off.
