# Tokens

Defined once in `src/index.css`. Nothing outside this set.

| Group | Values |
| --- | --- |
| Ground | `--ground` #070708, `--rail` #09090b, `--surface` #0c0c0f, `--surface-2` #121216, `--surface-3` #1a1a1f |
| Lines | `--line` white 8%, `--line-soft` white 5.5%, `--line-strong` white 15% |
| Ink | `--ink` #f3f3f4, `--ink-muted` #a2a2aa, `--ink-dim` #85858d |
| State | `--danger` #f27771, `--ok` #7fd394 |
| Light | `--aurora-violet` 0.2, `--aurora-teal` 0.12: a still pool under the floor |
| Radii | control 8 px, card 12 px, tags 4 px |
| Easing | `--ease-out` cubic-bezier(0.23, 1, 0.32, 1); 120 ms press, 150 ms controls, 220 ms page rise |
| Type | Geist Variable / Geist Mono Variable; UI 10.5–13.5 px, page titles 15 px, chat 13.5 px |

## Material

Achroma is the room: near-black ground, white ink, 1 px lines, one cold light
low in the frame. Clean is how it is furnished: flat panes, no gloss, no blur
behind content, no grain and no motion in the light.

| Class | What it is |
| --- | --- |
| `.bar` | Top bar: ground at 92% with a hairline bottom edge and a light backdrop blur |
| `.rail` | Sidebar and chat rail: a flat rail from #0a0a0c to #09090b, hairline on its right |
| `.card` | Page card, dialogs, sign-in: `--surface`, 1 px border, 12 px radius, one inset highlight |
| `.drawer` | Phone overlays: #0a0a0c, hairline edge, one deep shadow |
| `.tile` | Shortcut key: surface + hairline, lifts to surface-2 on hover |
| `.field` | Inputs and selects: #0a0a0c, hairline, 8 px radius; focus is a brighter line + 3 px halo |
| `.address` | Address bar: the same cut, 8 px radius |
| `.tab-on` | The selected tab: 7% white fill with an inset hairline |
| `.bubble-user` | User turn: surface-2 slab, hairline, 12 px radius |
| `.composer` | Message box + send button in one 12 px pane; focus lifts the edge |
| `.code`, `.inline-code` | Fenced blocks and inline commands |

Rules:

- The terminal is solid black (`.terminal-pane`). Text over a surface is never
  dimmed by a material.
- One accent: the light under the floor. Everything else is ink and grey.
- Icons are Lucide at 1.6–1.7 stroke; page icons are 16 px, controls 14–16 px.
- Separation comes from 1 px lines and one luminance step, not shadows.
- Motion is limited to presses and a 220 ms page rise; `prefers-reduced-motion`
  removes it.
