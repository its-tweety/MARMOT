# MARMOT UI & Pixel-Art Design System

MARMOT uses a **complex Minecraft pixel-art aesthetic** balanced with high readability for long wiki pages, dense colony tables, and AI chat responses. Any agent creating or editing UI components MUST follow these conventions.

---

## 1. Visual Identity & Core Rules

- **Dark mode only (Deepslate Void)**: Background uses `.mc-world-bg` (`#0e1015` with a subtle 24px block grid and soft emerald/copper/oak ambient glow).
- **Sharp pixel edges — NO soft rounded pills or blurry drop shadows**:
  - Use `0px` border radius (square pixel corners) everywhere.
  - Use crisp `2px solid #090b0f` borders and stepped 3D bevels (`inset 2px 2px` highlight, `inset -2px -2px` shadow, `0 3px 0` hard drop shadow).
- **Pixel-art graphics**:
  - All SVG icons must use `shapeRendering="crispEdges"` on a `16x16` integer grid (`src/components/pixel-ui/pixel-icons.tsx`).
  - All raster/canvas terrain overlays must use `imageRendering: "pixelated"`.
- **UI Language**: All interface copy, labels, buttons, empty states, and headings are in **English** (consistent with Minecraft and official MineColonies terms).

---

## 2. Color Palette (CSS Variables in `src/app/globals.css`)

| Token | Hex | Semantic Usage |
| :--- | :--- | :--- |
| `--mc-void` | `#0e1015` | Page canvas background |
| `--mc-deepslate` | `#161922` | Primary panel surface (`.pixel-panel`) |
| `--mc-stone` | `#212633` | Elevated / secondary panel (`.pixel-panel-stone`) |
| `--mc-oak` / `--mc-oak-light` | `#8c5a32` / `#b87e4d` | Hero banners, featured wood-grain headers (`.pixel-panel-oak`) |
| `--mc-emerald` | `#2ec26b` | Primary CTA, active nav, unlocked status, MineColonies accents |
| `--mc-copper` | `#33a396` | Secondary actions, Modlist accents, tool badges, crafting/info |
| `--mc-gold` | `#e6b83c` | Main titles (`#f7d665`), highlights, active work orders, AI prompts |
| `--mc-redstone` | `#d94c4c` | Destructive actions, errors, high-priority goals, combat/raids |
| `--mc-amethyst` | `#9f6be0` | University research, magic/education accents |
| `--mc-lapis` | `#4d80e6` | Logistics, NBT sync badges |
| `--mc-ink` / `--mc-muted` | `#eef2fa` / `#98a3bc` | Primary readable prose / secondary metadata |

---

## 3. Typography Rules

Three fonts are loaded in `src/app/layout.tsx`:

1. **`font-pixel` (`Silkscreen`)**:
   - **Use ONLY for**: page titles (`text-xl`/`text-2xl`), panel titles (`text-sm`), buttons, badges (`text-[10px]`), form labels (`text-[10px]`/`text-[11px]`), navigation links, and stat numbers.
   - **Never use for**: multi-sentence prose, wiki body paragraphs, or AI chat responses (keep those readable!).
2. **Default Body (`Inter`)**:
   - Use for all descriptions, wiki articles (`.marmot-prose`), chat messages, and table cells.
3. **`font-mono-code` (`JetBrains Mono`)**:
   - Use for coordinates (`X / Y / Z`), file paths (`world/region/r.0.-1.mca`), versions, NBT tags, slugs, and raw `CONTEXT.md`.

---

## 4. Reusable Primitives (Always Reuse First)

Located in `src/components/pixel-ui/`:

| Component / Class | Purpose |
| :--- | :--- |
| `PixelPanel` | Chiseled container (`variant="deepslate" \| "stone" \| "oak" \| "slot"`), optional `title`, `subtitle`, `headerRight`. |
| `PixelButton` | Tactile 3D button with press depression (`variant="emerald" \| "copper" \| "gold" \| "oak" \| "stone" \| "danger"`, `size="sm" \| "md" \| "lg"`). |
| `PixelBadge` | Sharp bordered micro-label (`tone="emerald" \| "copper" \| "gold" \| "stone" \| "redstone" \| "amethyst" \| "lapis" \| "oak"`). |
| `PixelIcon` | Crisp 16x16 pixel SVG icons (`castle`, `book`, `map`, `package`, `sparkles`, `compass`, `scroll`, `wrench`, `settings`, `upload`, `shield`, `users`, `home`). Add new icons here rather than mixing mismatched icon styles. |
| `MarmotMascot` | 16x16 pixel-art MARMOT builder mascot SVG. |
| `MarkdownRenderer` | Safe `react-markdown` + `remark-gfm` renderer with `.marmot-prose` styles and Next.js `<Link>` support. |
| `.pixel-slot` | Recessed dark inventory slot (`#10131b`) for nested cards, stat tiles, and list items inside a `PixelPanel`. |
| `.pixel-input` | Recessed dark input/select/textarea with emerald focus ring. |

---

## 5. UX & Layout Patterns

- **Page header rhythm**: Pixel icon + `font-pixel text-2xl text-[#f7d665]` title + muted 1-line description on the left; primary action `PixelButton`s (`size="sm"`) on the right.
- **Filterable collections**: Any list that can grow beyond ~10 items (Wiki, Buildings, Citizens, Mods) should include a search input (`type="search"` with `.pixel-input`), relevant filter controls, and a `showing / total` `PixelBadge`.
- **Feedback & safety**:
  - Destructive actions (delete colony, bulk delete mods, remove terrain layer) require a `confirm(...)` dialog.
  - Async actions disable their button (`disabled={busy}`) and surface clear inline green/red bordered status banners.
- **Responsive grids**: Use Tailwind responsive grids (`sm:grid-cols-2 lg:grid-cols-3`) and `flex-wrap` on action bars so layouts remain clean on laptop and tablet screens.
