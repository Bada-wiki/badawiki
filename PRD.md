# PRD: Badawiki — Idol Wiki Platform (`espejo` Skin)

## 1. Project Overview
- **Purpose:** Recreate the clean `espejo` skin design and layout as a full-featured K-pop idol group and member wiki platform supporting real-time search, full-page inline visual editing, source markup editing, footnotes, member intro card grids, discussions, revision history/diffs, and special pages.
- **Target Users:** Visitors browsing idol group/member pages and discussions, plus verified admins creating and editing wiki documents.
- **Deployment:** Works identically on static hosting (GitHub Pages) and the local Node.js static server ([server.js](file:///c:/Users/이형출/Desktop/바다위키/server.js)), with real-time persistent storage synced via **Firebase Realtime Database**.

---

## 2. Design System (`espejo` Skin)

### 2.1 Color Palette ([style.css](file:///c:/Users/이형출/Desktop/바다위키/style.css))
| Element | Light Mode | Dark Mode (`dark`) | Black Mode (`black`) |
| :--- | :--- | :--- | :--- |
| Outer Background (`--bg-outer`) | `#efefef` | `#161719` | `#000000` |
| Card / Body Background (`--bg-card`) | `#ffffff` | `#1f2023` | `#0a0a0c` |
| Subtle Surface (`--bg-subtle`) | `#f7f7f7` | `#27292d` | `#141518` |
| Borders (`--border-main`) | `#cccccc` | `#3b3e45` | `#2a2c32` |
| Accent Color (`--brand`) | `#00a495` | `#00897b` | `#008275` |
| Internal Links / Numbers (`--link`) | `#0275d8` | `#e8833a` | `#e8833a` |
| Missing Document Link (`--link-red`) | `#d9534f` | `#ff6b6b` | `#ff6b6b` |
| External Link Badge (`--link-ext-bg`) | `#2e8b57` | `#388e3c` | `#388e3c` |
| Open Discussion Highlight (`--bg-active-discuss`) | `#d7f3e3` | `#193b2d` | `#122e22` |

### 2.2 Global Layout ([index.html](file:///c:/Users/이형출/Desktop/바다위키/index.html), [style.css](file:///c:/Users/이형출/Desktop/바다위키/style.css))
1. **Top Navigation Bar (`.navbar`):**
   - Left: Brand logo + site title (`Badawiki`, navigates to home), `Recent Changes`, `Recent Discuss`, `Special ▾` dropdown
   - Right: Random Page button, search box (`Search here...` + Search + Go `→` + live autocomplete dropdown), User/Preferences/Admin Lock menu
2. **Main 2-Column Container (`.page-container`):**
   - Left main column (`.main-card`): Document view, inline edit view, source editor, history/diff, discussion, search, and special pages
   - Right sidebar (`.sidebar`, `280px`):
     - **Trending Searches Card:** Single-line auto-rotating ticker + hover/click overlay ranking `#1–10`
     - **Recent Changes Card:** `>` More link + recently edited documents with relative timestamps (`Just now`, `10s ago`, `3m ago`)
3. **Responsive Layout:** Single-column stack below `1024px`, compact mobile layout below `720px`
4. **Floating Utilities:** Bottom-right scroll controls (`↑` / `↓`), footnote hover popover (`#footnotePopover`), modal dialog (`#appModal`), and top notification toast (`#saveToast`)

### 2.3 Page Components ([data.js](file:///c:/Users/이형출/Desktop/바다위키/data.js), [script.js](file:///c:/Users/이형출/Desktop/바다위키/script.js))
- **Landing Home & Document View:** Opens the most recently edited document automatically (or an English welcome/creation screen when the database has no documents).
- **Document Header:** Editable title (with optional team logo and custom text color), `Last edited`, Star button (`☆/★`), `Edit`, `Discuss`, `History`, `⋮` More menu
- **Category Bar:** `Categories:` tag chips + `More`/`Less` toggle
- **Idol Navbox (`{{{#!idol_nav ...}}}`):** Group title/subtitle, optional logo, customizable background/text colors, `[ Expand · Collapse Members ]`, member pills
- **Top Split Layout:** Left hierarchical `Table of Contents` + right **Idol Infobox (`{{{#!idol_infobox ...}}}`)** (team logo, accent/text color, photo banner or SVG silhouette, profile rows)
- **Member Intro Card Grid (`{{{#!member_grid ...}}}`):** Multi-column card grid inside the Members section (accent group header bar, portrait photo per member, accent name bar, birthdate/age row, crisp inline SVG nationality flags such as `KR | US`, `AU`)
- **Logo Showcase Frame (`{{{#!logo_showcase ...}}}`):** Editable frame separating independent **Logo Frame** and **Symbol Frame** cards (`data-logo-kind`, per-frame `--cell-accent` & `--cell-text` colors, captions, images, individual add/delete) above a collapsible past-logos archive grid (`[ Expand/Collapse ]`)
- **YouTube Track / MV & Lyrics Frame (`{{{#!track_card ...}}}`):** Interactive track showcase card with live YouTube link attachment (auto-generates video thumbnail, watch overlay, and click-to-play iframe embed), customizable accent card header (track title, track number, duration, description), and expandable collapsible `[ View lyrics ]` box supporting multi-line and colored member parts
- **Footnotes & License Footer:** Bottom reference list (`[^1]: ...`) with jump links back up to superscripts (`[1]`, `[2]`, ...), excluded from the Table of Contents

---

## 3. Core Functional Requirements

### F1. Search, Autocomplete & Navigation
- Real-time substring title autocomplete dropdown
- Exact-match navigation and `#redirect [[Target]]` handling
- Direct creation prompt when visiting nonexistent pages (Idol Group, Solo Member, or Blank Page)
- Namespaces (`Badawiki:`, `User:`, `Template:`, `Category:`, `Help:`, `File:`) and Random Page navigation

### F2. Lightweight Namumark Parser, Footnotes & Member Grid
- Section headings (`== ~ ======`) parsed into collapsible sections and hierarchical TOC
- Inline formatting: `'''bold'''`, `''italic''`, `~~strike~~`, `__underline__`, `^^sup^^`, `,,sub,,`, custom text color `{{{#hex ...}}}`
- Internal links (`[[Page]]`, `[[Page|Label]]`) and external URLs
- **Namumark-style Footnotes:**
  - Supports `{phrase or clause}[1]` (live auto-conversion while typing in Full-Page Edit Mode as well as parser support), `[^1]` with bottom `[^1]: explanation` definitions, plus legacy `[* ...]`, `[*^name ...]`, `[*@name]`
  - Hovering any superscript `[n]` displays `#footnotePopover` with formatted links; clicking `[n]` scrolls smoothly to the footnote at the bottom of the page; clicking `[n]` in the bottom list jumps back to the reference
  - Footnotes are rendered at the very bottom above the license footer and are excluded from the Table of Contents
- **Member Intro Card Grid (`{{{#!member_grid ...}}}`):** Editable multi-column member showcase cards with portrait photos, names, birthdates/ages, and nationality flag badges
- **Logo Showcase & YouTube Track Frames (`{{{#!logo_showcase ...}}}`, `{{{#!track_card ...}}}`):** Inline-insertable and independently editable **Logo Frame**, **Symbol Frame**, collapsible **Past Logos** archive, and YouTube track/lyrics cards (`+ Logo Frame`, `+ Symbol Frame`, `+ YouTube Track` in inline edit mode)

### F3. Full-Page Inline Edit Mode & Source Editor
- **Inline Edit Mode (`?view=edit`):**
  - Directly edit document title, categories, navbox, infobox (logo, colors, photo crop/URL/Cloudinary upload/drag-drop/paste, draggable profile rows), TOC (drag-to-reorder, promote/demote heading depth, add/delete sections), **Member Intro Card Grid** (group title, accent/text colors, drag-to-reorder cards, Cloudinary card photo upload/URL/clear, name, birthdate, live flag code editor, add/remove cards), **Logo & Symbol Showcase Frames** (independent Logo/Symbol frame per-card `Bg`/`Text` colors, captions, images, individual delete, `+ Logo Frame`/`+ Symbol Frame`/`+ Past Logo`, collapsible past-logos grid), **YouTube Track Frames with Separated Lyrics Sub-Frame** (editable toggle label `[ View lyrics ]`, lyrics body editor, independent `Delete Lyrics Frame` / `+ Lyrics Frame` controls), **Original-Proportion Image Frames (`image_frame`)** (`+ Image Frame` toolbar button, renders uploaded Cloudinary or external photos at natural uncropped aspect ratio with `Original` / `Fit Width` size toggle, optional caption bar, border/caption colors, and `Delete Frame`), body text, **live `{text}[n]` footnotes & bottom footnote editor**, site chrome/sidebar trending keywords, and text/link colors
- **Cloudinary Original-Quality Image Hosting:**
  - All `📷` / file / drag-and-drop / paste image uploads (`uploadImageToCloudinary`) POST `FormData(file, upload_preset)` to the Cloudinary Unsigned Upload API (`https://api.cloudinary.com/v1_1/jjhablmd/image/upload`, preset `badawiki_upload`)
  - Shows `"Uploading..."` on active upload controls, stores only the returned `secure_url` in document JSON/markup, alerts on upload error, and restores button state in `finally`
- **Whole-Frame Deletion (`Delete Frame`):** Every frame container (Idol Navbox, Idol Infobox, Member Intro Grid, Logo Frame, Symbol Frame, Past Logos Frame, YouTube Track Frame, Separated Track Lyrics Sub-Frame, Original-Proportion Image Frame, Fold Block) exposes an explicit `Delete Frame` button in Inline Edit Mode (`<!-- no_member_grid -->`, `<!-- no_logo_showcase -->`, `<!-- no_track_card -->` prevent deleted auto-frames from reappearing on reload)
- **Source Editor (`?view=source`):** Markup toolbar, live preview tab (including infobox, member grid, and footnotes), edit summary
- **ACL Protection:** Restricts editing on protected pages (`Badawiki:Main`, `Badawiki:Policy`) unless ACL is unlocked via `⋮`

### F4. Admin Password Protection
- Prompts for admin password **`0808`** before entering edit/source views, creating pages, saving, reverting, toggling ACL, or resetting seed data
- Stored in `sessionStorage` so admins do not need to re-enter until closing the browser/tab (manual lock available under User Menu)

### F5. Firebase Realtime Database Sync
- Loads Firebase Compat SDK (`10.14.1`) in [index.html](file:///c:/Users/이형출/Desktop/바다위키/index.html) and connects in [script.js](file:///c:/Users/이형출/Desktop/바다위키/script.js) to `https://badawiki-2bc38-default-rtdb.firebaseio.com/`
- Root structure (`badawiki/meta`, `badawiki/docs/<docKey>`, `badawiki/discussions/<docKey>`)
- Auto-seeds English sample documents from [data.js](file:///c:/Users/이형출/Desktop/바다위키/data.js) when Realtime Database is uninitialized
- Persists changes immediately with `try / catch / finally` save-button recovery (prevents stuck `"Saving..."` state) and displays **`"Saved!"`** toast on completion
- `pruneRevisionsForRtdb` drops historical revisions containing legacy `data:image/...` Base64 payloads and caps stored `revisions` to the 3 most recent entries to prevent Firebase `"Write too large"` errors

### F6. History, Diff, Discuss & Special Pages
- Revision history, byte delta, Raw/Blame/Revert, inline & side-by-side LCS line diff
- Per-page discussions with status transitions (`Open`, `Paused`, `Closed`) synced to RTDB
- Special pages: `Recent Changes`, `Recent Discussions`, `Backlinks`, `Wanted Pages`, `Orphaned Pages`, `Uncategorized Pages`, `Short`/`Long Pages`, `Oldest Pages`, `Categories`, `Starred Documents`, `RandomPage`, `Wiki Statistics & License`

---

## 4. File Structure
| File | Role |
| :--- | :--- |
| [index.html](file:///c:/Users/이형출/Desktop/바다위키/index.html) | English SPA shell, navigation bar, sidebar, popover, modals, toast, Firebase SDK scripts |
| [style.css](file:///c:/Users/이형출/Desktop/바다위키/style.css) | `espejo` Light/Dark/Black themes, infobox/navbox/member-grid/footnote styles, inline editing styles |
| [data.js](file:///c:/Users/이형출/Desktop/바다위키/data.js) | English seed data (IVE, aespa, LE SSERAFIM, NewJeans, members), SVG flag/portrait/grid/infobox renderers |
| [script.js](file:///c:/Users/이형출/Desktop/바다위키/script.js) | Firebase Realtime Database sync, Cloudinary upload (`jjhablmd`/`badawiki_upload`), revision pruning, admin auth (`0808`), Namumark/footnote parser & serializer, inline/source editors |
| [server.js](file:///c:/Users/이형출/Desktop/바다위키/server.js) | Local Node.js static HTTP server (`127.0.0.1:3000`, `no-store` headers) |
| [PRD.md](file:///c:/Users/이형출/Desktop/바다위키/PRD.md) | Badawiki Product Requirements Document |
