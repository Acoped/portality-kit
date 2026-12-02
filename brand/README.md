# Portality brand kit

The Portality mark (an octagon frame around a door) and the wordmark PORTALITY, redrawn as exact vector art from the
studio's 512 px logo: every edge, corner radius and colour was measured against the original (see `check/`). Use the
SVGs wherever you can; the PNGs are ready-made renders of the same files.

The Portality name, mark, wordmark and splash are Portality AB's brand assets. They are not open-licensed: use them
unchanged, to show a game is made by Portality.

The animated splash is in `../splash/` (its own README).

## Files

### `svg/`: the vector masters

| File | What | Size (units) |
|---|---|---|
| `portality-mark_<scheme>.svg` | The mark alone | 245.2 x 226.8 |
| `portality-wordmark_<scheme>.svg` | The wordmark alone | 4962 x 643 (7.7 : 1) |
| `portality-horizontal_<scheme>.svg` | The mark, the wordmark to its right, centred on the mark | 1115.0 x 226.8 (4.9 : 1) |
| `portality-stacked_<scheme>.svg` | The mark over the wordmark | 630.1 x 367.2 (1.7 : 1) |
| `portality-mark_color-on-navy.svg` | The original's composition: the mark on a navy square | 512 x 512 |
| `portality-icon.svg` | The app icon: the mark at 70 % of a navy square's width | 1024 x 1024 |
| `portality-icon-small_<px>.svg` | The app icon redrawn for 16, 24 and 32 px: bolder strokes on whole pixels, the door flat cyan, the mark at 87.5 % of the square | 16, 24, 32 |

Every SVG is cropped tight to its artwork with a transparent background (except the navy squares and icons), so add
the clear space below yourself. The wordmark is outlined paths: no font is needed to use any file.

`<scheme>` is one of four colour schemes:

| Scheme | Frame and wordmark | Door | Use it on |
|---|---|---|---|
| `color-on-dark` | White `#FFFFFF` | The cyan gradient | Navy, black, dark and photographic backgrounds (the main version) |
| `color-on-light` | Navy `#01295D` | The deeper cyan gradient (see Colours) | White and light backgrounds |
| `white` | White | White | One colour on dark: overlays, watermarks, engraving |
| `black` | Black `#000000` | Black | One colour on light: print, stamps, embossing |

### `png/`: renders

Each SVG of `svg/` rendered with its longest side at 64, 128, 256, 512, 1024 and 2048 px:
`portality-<lockup>_<scheme>_<px>.png`, plus `portality-mark_color-on-navy_<px>.png` and `portality-icon_<px>.png`.
Transparent backgrounds except the navy squares. 108 files.

### `icons/`: the app icon

| File | What |
|---|---|
| `portality-icon_<px>.png` | The icon at 16, 24, 32, 48, 64, 128, 180 (Apple touch icon), 192 (Android and web app), 256, 512 and 1024 px; at 16, 24 and 32 px the small icon (`svg/portality-icon-small_<px>.svg`), drawn for those sizes, not scaled down |
| `portality.ico` | Windows: 16, 24, 32, 48, 64, 128 and 256 px in one file (PNG-coded; 16 to 32 the small icon) |
| `portality.icns` | macOS: 16 to 1024 px, @1x and @2x (PNG-coded; 16 and 32 the small icon) |

### `check/`: the fit against the original

| File | What |
|---|---|
| `kit_mark_at_original.png` | The kit's mark drawn at the original logo's size and position (512 x 512) |
| `mark_vs_original.png` | The original, the kit's mark and their difference (x4) side by side, with 4x crops of the top, the left end and the left foot. They differ by 2.0 of 255 on average, the JPEG's soft edges |

## Colours

| Name | Hex | RGB | Where |
|---|---|---|---|
| Navy | `#01295D` | 1, 41, 93 | The logo's ground; the frame and the wordmark on light backgrounds |
| White | `#FFFFFF` | 255, 255, 255 | The frame and the wordmark on dark backgrounds |
| Cyan, door top | `#33D1FF` | 51, 209, 255 | The door's gradient at its apex |
| Cyan, door bottom | `#5DE5FD` | 93, 229, 253 | The door's gradient at its feet (a straight vertical gradient) |
| Cyan, flat | `#48DBFE` | 72, 219, 254 | The gradient's middle, where a gradient cannot be used (embroidery, UI accents, the small icon's door) |
| Cyan on light, door top | `#0A8FD0` | 10, 143, 208 | The door's gradient at its apex on light backgrounds (`color-on-light`): 3.6 : 1 against white |
| Cyan on light, door bottom | `#1FB5EA` | 31, 181, 234 | The same at its feet: 2.4 : 1 against white (the dark version's cyans are 1.8 : 1 and 1.5 : 1 there, too faint) |
| Night | `#000814` | 0, 8, 20 | The splash's darkest navy, for backgrounds beside the splash |

The wordmark's font is Rajdhani SemiBold (600, SIL Open Font License 1.1), in capitals, tracked +10 % (100/1000 em).
Text set next to the logo (a tagline) can use Rajdhani SemiBold or Medium; never retype the wordmark itself.

## Clear space and minimum size

The unit is **D**, the width of the door's stroke: 20.6 units in the 226.8-unit-high mark, about 1/11 of the mark's
height.

- **Clear space**: at least 2 D (about a fifth of the mark's height) on every side of the mark or a lockup, measured
  from its outermost edge. Keep text, other logos, frame edges and busy detail out of it. The icon's navy square
  carries its own margin.
- **Minimum size on screen**: the mark 24 px high; the horizontal lockup 120 px wide; the stacked lockup 80 px wide;
  the wordmark alone 96 px wide. Below 24 px use the icon (`icons/`: at 16, 24 and 32 px it is the small icon, redrawn
  on whole pixels for those sizes).
- **Minimum size in print**: the mark 8 mm high; the horizontal lockup 30 mm wide; the stacked lockup 20 mm wide.

Do not stretch, rotate, outline, shadow or recolour the mark outside the four schemes, put `color-on-dark` on a light
background, or place the mark over a busy picture without a dark plate behind it.

## How the kit was made

From the Us vs Them repository (PT20 P17), Godot 4.7.2 and Python 3 with numpy and Pillow:

```bash
# The SVGs (also written to tools/brand/svg/, the committed sources), the PNGs, the icons and the check picture,
# then the check beside the original; every process with APPDATA under the repository's build/:
python -E -P -X utf8 tools/brand/splash/render.py --godot <Godot_v4.7.2-stable_win64.exe> \
    --godot-console <Godot_v4.7.2-stable_win64_console.exe> --only kit
```

By hand, with APPDATA set to a folder under the repository's `build/` first (the scripts stop without it):

```bash
Godot_v4.7.2-stable_win64_console.exe --headless --path tools/brand --log-file <abs log> -s res://make_kit.gd \
    -- out=<abs repo>/build/kit/brand
python -E -P -X utf8 tools/brand/fit_mark.py compare build/kit/brand/check/kit_mark_at_original.png \
    build/kit/brand/check/mark_vs_original.png
```

The geometry is in `tools/brand/portality_mark.gd` (every number measured by `tools/brand/fit_mark.py` against
`tools/brand/reference/portality-logo-512.jpg`); the wordmark's outlines come from `tools/brand/outline_wordmark.gd`.
