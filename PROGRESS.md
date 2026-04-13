# ASPHODEL — BUILD PROGRESS TRACKER
*Against the v7.0 Full Product Brief. Updated 2026-04-12.*

---

## THE VISION

> *"Asphodel is not a productivity tool. It is a witness. Not coaching you, not optimising you — just reading what you have been writing and occasionally saying: I noticed something."*

**The name:** In Greek mythology, the Asphodel Meadows are where ordinary souls wander after death — the vast, dim plain between worlds where the unremarkable go. Not judged. Not condemned. Just left there. Forgotten. That is what happens to your notes. Every thought that seemed worth capturing is wandering in an asphodel field right now. This app walks through the field. It reads the wandering thoughts. It finds the ones worth bringing back.

**The pitch:** You know how everyone has a junk drawer? Batteries, old menus, a pen that might work. Nobody organises the junk drawer. You just throw stuff in and trust that when you need something, you'll find it. Your notes are that drawer — except the drawer is six different apps, a stack of Google Docs, a voice memo you never replayed, and seventeen screenshots of things you meant to do something with. None of it connects. None of it talks to you. It just sits there. Asphodel reads it.

**The emotion:** Not productivity, not organisation. Being understood by a tool for the first time.

**The philosophy:** Asphodel is the philosophical antithesis of Notion. Where Notion demands structure before thought, Asphodel demands nothing. Where Notion accumulates configuration, Asphodel accumulates intelligence. Where Notion is a filing cabinet, Asphodel is a field. Input is raw material. The insight is the product. The scribble can eventually go.

**The user in three moments:**
- *3am, lying in bed.* A thought arrives. They press Cmd+Shift+D. A void splashes onto their screen like black ink spreading across water. They write in a rush. They close it. They do not organise it. That is the correct behaviour.
- *Three days later, writing an essay.* A single grey line drifts up: 'This is the third time this week you have written about the same unresolved question.' They did not know. The observation reframes the essay. This is the moment the product earns loyalty.
- *Two months in, before an exam.* They open the archive. Months of distilled notes in blue-white text like a night sky they filled in without knowing it. They feel their past thinking was saved rather than lost. That feeling — your own intelligence returned to you — is the product's deepest promise.

**The app lives or dies on two interactions:** the liquid void splash and the distill moment. Everything else is infrastructure. A version of Asphodel that does only capture + distill with the void animations rendering correctly is already better than every notes app that exists.

---

## STATUS KEY

- `[x]` — Done and in production code
- `[~]` — Partially implemented / approximated
- `[ ]` — Not yet built

---

## 04 / CORE FEATURES

### 4.1 Capture Layer — The Hungry Void

| Requirement | Status | Notes |
|---|---|---|
| Route `/capture`, full-bleed `#000000` | `[x]` | |
| No title, no category, no template, no placeholder | `[x]` | Only a `#303030` cursor |
| Text colour: new text `#909090`, settles to `#E8E8E8` after 1500ms per-sentence | `[x]` | Via `.sentence-forming` / `.sentence-settled` spans |
| Font: Liberation Mono 16px, line-height 1.8 | `[x]` | |
| Auto-save debounced 2s, no save button, no toast | `[x]` | |
| Escape saves and routes to `/inbox` | `[x]` | |
| Voice: single mic icon, opacity 0 → 0.35 hover → 0.7 recording | `[x]` | Whisper transcription via OpenAI/Google |
| No audio stored server-side | `[x]` | Audio sent, transcribed, discarded |
| Image/screenshot: paste (Cmd+V) or drag-drop, inline, opacity 0.85, border-radius 4px | `[~]` | Paste works, renders as markdown `![image](dataUrl)`. Drag-drop not wired. |
| Multiple images per note | `[~]` | Multiple pastes work; no internal image ID assigned |
| Mixed notes: text + voice + images in any order | `[x]` | |
| Note threading: 'continue that thought?' whisper if new capture within 60 min | `[x]` | Prompt at bottom, link/dismiss |
| Quick type-tags: `/task`, `/q`, `/idea`, `/ref` at line start | `[ ]` | Type-tag picker exists but slash-command parsing not implemented |
| Note splitting: AI detects two distinct ideas, 'Split?' prompt in inbox | `[~]` | Split prompt shown for notes >280 chars; no AI embedding-distance check — uses double-newline heuristic |
| Capture history drawer: Cmd+H, last 5 note previews | `[x]` | Shows last 8 |
| Time context: capture hour stored in metadata | `[x]` | `capture_hour` column in schema |
| Character count: appears after 500 chars, bottom-right, `#303030`, 10px Helvetica | `[x]` | |
| Design rule: capture never asks for title/category/tag/folder | `[x]` | |

### 4.2 AI First Pass (background, silent)

| Requirement | Status | Notes |
|---|---|---|
| Fires 3 minutes after `last_edited_at` via Inngest delay | `[x]` | Throttled per `note_id` |
| Classifies: what is this about? | `[x]` | Via `analyzeNoteContent()` |
| Type tag detection (7 types) | `[x]` | idea / task / question / observation / reference / lecture-note / feeling |
| Connects to anything in past 14 days (pgvector cosine > 0.82) | `[~]` | Soul match uses 0.86 threshold; general 0.82 connection scan not implemented separately |
| Flags if something is missing that would make this more useful | `[~]` | `surface_text` field addresses this but prompt is not explicitly "what's missing" |
| Surface threshold: confidence > 0.75 | `[x]` | |
| Surface presentation: single line in `#C0C0C0`, opacity 0→1 AND translateY(6px)→0 over 800ms | `[x]` | Via `surface-fade` keyframe |
| Dismissal: tap to dismiss, fades 400ms | `[ ]` | Surface displayed but no dismiss interaction in NoteCard |
| Response: type below surface line, stored in `surfaces.response_text` | `[ ]` | Column exists in schema; no UI to respond |
| Does not repeat after dismissal | `[ ]` | No dismiss action implemented |
| Feelings never auto-surfaced | `[x]` | `type_tag !== 'feeling'` guard in Inngest |

### 4.3 Note Types and Behaviours

| Type | Requirement | Status |
|---|---|---|
| `idea` | Stored as-is, contributes to pattern detection, no chrome | `[x]` |
| `task` | Checkbox on hover, completion cross-fades text `#E8E8E8→#404040` over 600ms, note drifts to bottom | `[~]` | Checkbox + strike-through done; no drift-to-bottom animation |
| `question` | Faint `?` badge, can mark answered | `[~]` | "open"/"answered" badge shown; no `?` badge in `#3A4A6B` — text labels instead |
| `question` | Unanswered >7 days surfaces automatically | `[ ]` | Not implemented |
| `observation` | Contributes to pattern detection, no chrome | `[x]` |
| `reference` | URL + faint link preview below note | `[~]` | URL stored; no link preview rendered |
| `lecture-note` | Auto-connected to same-day lecture-notes | `[ ]` | Not implemented |
| `feeling` | Never auto-distilled, never in query results, never in weekly pattern | `[x]` | AI reads for pattern context only |

### 4.4 The Distill Button — Crystallisation

| Requirement | Status | Notes |
|---|---|---|
| Hover reveals distill button sliding from right edge (translateX(8px)→0, 200ms) | `[x]` | |
| POST to `/api/distill`, bottom sheet rises (translateY(100%)→0, 300ms cubic-bezier) | `[x]` | |
| Liberation Serif, `#FFFFFF`, 15px, streams via API — no spinner | `[~]` | Text appears after full response (no true streaming via ReadableStream) |
| Three buttons: Keep Both / Replace / Edit then Keep | `[x]` | Edit toggle + keep-both + replace |
| Replace animation: raw fades 300ms, white flash at 150ms, height collapses 600ms, distilled fades in at 300ms | `[~]` | CSS classes exist; full beat-by-beat animation not fully orchestrated client-side |
| Mode — Standard distill: 1–3 sentences | `[x]` | |
| Mode — Distill to question | `[x]` | |
| Mode — Distill to action | `[x]` | |
| Mode — Distill to title | `[x]` | |
| Distill Chain: second-pass, preserves `distilled_v1` | `[x]` | Chain toggle in sheet |
| Re-distillation from archive with last-30-days context | `[ ]` | Archive NoteCard has no distill action; re-distill with context not implemented |
| Comparative distillation: multi-select 2–3 notes → synthesise | `[~]` | API + DistillSheet support `note_ids[]`; no multi-select UI in inbox/archive |
| Batch distill: long-press multi-select, 'Distill all' | `[ ]` | No multi-select UI |
| Distillation confidence dot: 1px `#C8D0E0` circle below type badge | `[x]` | |

### 4.5 Auto-Clearing Mechanism

| Requirement | Status | Notes |
|---|---|---|
| 30-day soft label: 'Untouched for 30 days. Distill and archive, or keep?' | `[~]` | "aging — 30d" pill shown; no inline Distill/Keep actions |
| 7 more days ignored → AI auto-distills and archives | `[~]` | Inngest `agingNotes` cron archives at 37d but does NOT actually call the distill AI — archives raw |
| Note aging: opacity scale day 0=1.0 → day 30=0.6 | `[x]` | Linear scale applied to card |
| Toggle in settings | `[x]` | `auto_clear_enabled` toggle in settings |

### 4.6 Weekly Pattern Surface (PAID)

| Requirement | Status | Notes |
|---|---|---|
| Activates after 14 days of data | `[x]` | Requires ≥5 notes |
| Inngest cron Sunday 22:00 UTC | `[x]` | |
| Delivered Monday as pinned card with 2px left border `#3A4A6B` drawing top-to-bottom over 600ms | `[x]` | |
| Card: dominant theme, 2–3 evidence excerpts, one open question | `[~]` | Theme + open question shown; evidence_note_ids stored but not rendered as excerpts |
| Free users: content blurred blur(6px), one line visible, upgrade prompt | `[x]` | |

### 4.7 Archive Query Mode (PAID, COSMIC MODE)

| Requirement | Status | Notes |
|---|---|---|
| Four pre-built queries (exact from brief) | `[x]` | Matches brief §4.7 |
| Not a chat interface | `[x]` | Pre-built buttons only |
| Results stagger in: 60ms between, translateY(12px)→0 AND opacity 0→1 over 400ms | `[~]` | Results appear via SemanticSearchDialog — stagger animation not applied to query results |
| Timeline view: notes on horizontal axis, zoomable | `[~]` | Timeline view exists, grouped by month; not a true horizontal axis — it's a vertical list grouped by month label |
| Note genealogy: 'distilled from N drafts, 1 fragment' | `[ ]` | Not implemented |
| Note reactions: single emoji per note, feeds pattern detection | `[x]` | `reaction_emoji` column; UI to set it exists |
| Archive export: markdown or PDF, grouped by type_tag | `[~]` | Markdown export done; PDF not done; not grouped by type_tag (grouped by date) |
| Temporal search: Cmd+K with date syntax e.g. 'attention October' | `[~]` | Semantic search exists; date filter param exists in API but no date-syntax parsing in UI |

### 4.8 Soul Surfacing (named feature)

| Requirement | Status | Notes |
|---|---|---|
| Cosine similarity > 0.86 to an archived note older than 21 days | `[x]` | Via `find_soul_match` Supabase RPC |
| Separator `#3A4A6B` (not `#2A2A2A`) | `[x]` | |
| Label `'from the field.'` in `#3A4A6B`, 7px | `[x]` | |
| Animation: translateY(12px)→0 over 1200ms ease-out | `[x]` | `soul-surface-rise` keyframe |
| Shimmer trail below: opacity 0→0.3→0 over 600ms | `[x]` | `soul-shimmer` keyframe |
| Link below: '→ see original, [date]' in `#3A4A6B` | `[ ]` | Surface shows text; no link to original note |

### 4.9 Semantic Search (Cmd+K)

| Requirement | Status | Notes |
|---|---|---|
| Pill-shaped bar expands from centre: 0px→400px, 200ms ease-out | `[~]` | Dialog opens; no pill-expand animation from screen centre — modal overlay |
| Background `#0A0E18`, placeholder 'search the field...' in `#3A4A6B` | `[~]` | Placeholder text differs slightly |
| Semantic via pgvector embeddings, 300ms debounce | `[x]` | |
| Escape closes | `[x]` | |
| No history stored | `[x]` | |

### 4.10 The Field View (v1.5)

| Requirement | Status | Notes |
|---|---|---|
| Notes as particles on `#080B14` canvas, 3–5px circles | `[~]` | `FieldView` component exists; positioned as cards, not canvas particles |
| Brightness = distillation confidence | `[ ]` | Not implemented |
| Colour by type | `[ ]` | Not implemented |
| Position by embedding cluster | `[ ]` | Notes positioned by hash of ID — not real embedding clusters |
| Constellation connections: 1px lines at opacity 0.15 between similarity > 0.82 pairs | `[ ]` | Not implemented |
| Hover: expands to 12px, serif tooltip. Click opens in cosmic mode | `[ ]` | Cards open search instead |
| Scroll to zoom | `[ ]` | Not implemented |

### 4.11 Onboarding — Junk Drawer Import

| Requirement | Status | Notes |
|---|---|---|
| 'Bring your mess with you' on first login | `[x]` | |
| Import from Apple Notes (export), Notion (CSV), Google Keep (JSON) | `[x]` | |
| Plain text paste | `[x]` | |
| 'Start fresh' always available | `[x]` | |
| Slow-filling void animation during import: 1px dots accumulating | `[ ]` | Import runs but no animated void fill |
| Count shows '47 thoughts arriving...' | `[ ]` | No live count during import |
| First-pass pipeline queues imported notes with staggered delays | `[~]` | Notes inserted; Inngest fires for each but no stagger |

### 4.12 Shareable Notes (v1.5)

| Requirement | Status | Notes |
|---|---|---|
| Any distilled note shareable as read-only link | `[x]` | `share_token` UUID generated, `/share/[token]` route |
| Renders in stark mode: `#FFFFFF` on `#000000`, Liberation Serif | `[x]` | |
| Branding: 'made in asphodel.' bottom-right, `#303030` | `[x]` | |
| No sign-in required | `[x]` | |

---

## 05 / UI & AESTHETIC — TRI-VOID SYSTEM

### Mode 1: Capture (Pure Black Void)

| Token | Requirement | Status |
|---|---|---|
| Background | `#000000` true void | `[x]` |
| Text (forming) | `#909090` | `[x]` |
| Text (settled) | `#E8E8E8` after 1.5s | `[x]` |
| Placeholder | `#303030` cursor only | `[x]` |
| UI chrome | Nothing visible; mic at 0.35 opacity hover | `[x]` |
| Font | Liberation Mono 16px, line-height 1.8, no exceptions | `[x]` |

### Mode 2: Archive (Cosmic Void)

| Token | Requirement | Status |
|---|---|---|
| Background | `#080B14` | `[x]` |
| Cards | `#0E1220` | `[x]` |
| Card text | `#C8D0E0` | `[x]` |
| Type tags | `#3A4A6B` text on `#1A2035` bg | `[x]` |
| Weekly digest | `#101828` card, 2px left border `#3A4A6B` | `[x]` |
| Font | Liberation Serif for distilled, Helvetica for chrome | `[x]` |

### Mode 3: Distilled Output (Stark Void)

| Token | Requirement | Status |
|---|---|---|
| Distilled text | `#FFFFFF` | `[x]` |
| Background | `#000000` | `[x]` |
| Font | Liberation Serif, 14px, generous line-height | `[x]` |
| Size | Slightly smaller than raw capture | `[x]` |
| Animation | 600ms ease-in-out height collapse, white flash at midpoint | `[~]` | CSS exists; not fully orchestrated |

### Shared UI Tokens

| Token | Requirement | Status |
|---|---|---|
| Dividers | `#2A2A2A` | `[x]` |
| AI surface text | `#C0C0C0` | `[x]` |
| Soul surface sep | `#3A4A6B` | `[x]` |
| Motion | Nothing bounces, nothing glows, motion is information | `[x]` |
| Icons | 1.5px stroke line only, never filled, never rounded-square | `[x]` | Via Lucide |
| Spacing | Line-height 1.8 capture, 1.6 archive | `[x]` |
| Border radius | 4px images, 8px cards, 0px everything else | `[x]` |
| Cursor (archive) | 8px circle `#C8D0E0` 40% opacity, expands 16px ring on note hover | `[~]` | 28px ring cursor implemented; 8px inner dot via `::before`; expand-on-hover not wired |
| Cursor (capture) | Default text cursor | `[x]` |

---

## 05b / ANIMATION & INTERACTION BIBLE

| Effect | Requirement | Status |
|---|---|---|
| **Breathing void** | Radial pulse, 6s sine, opacity 0→0.04, pointer-events none | `[x]` | `capture-ambient__breath` |
| **Film grain** | SVG/noise overlay, opacity 0.035, mix-blend-mode screen, static | `[x]` | `capture-ambient__grain` |
| **Hunger state** | Conic-gradient, opacity 0.03, rotates 1 turn/90s, disappears on first keypress | `[x]` | `capture-ambient.is-hungry` states |
| **Cursor idle pulse** | Blink slows from 530ms to 2000ms breath after 20s idle | `[~]` | Idle state tracked; blink-speed CSS change not implemented |
| **Idle vignette** | Radial vignette at edges, appears over 3s after 20s no typing, instant removal | `[x]` | `capture-ambient__vignette` |
| **Mic icon idle breath** | Opacity oscillates 0.2→0.35 on 4s sine, only when idle | `[~]` | Mic opacity is 0 normally / 0.35 hover / 0.82 recording; no idle breath oscillation |
| **Cursor trail** | 3 trailing positions at 1.5%/0.8%/0.4% opacity via rAF | `[x]` | Tracked with mousemove history |
| **Keystroke ripples** | Radial ripple from caret, 0→80px, opacity 0.05→0, 700ms, max 3 active | `[x]` | |
| **Text arrival gravity** | New words translateY(3px)→0, 100ms ease-out | `[x]` | `void-arrival` keyframe |
| **Text settling** | `#909090` → `#E8E8E8` per-sentence, 1500ms | `[x]` | |
| **Focus deepening** | After 90s typing, vignette opacity 0.25→0.33 over 10s | `[x]` | `is-focused` state |
| **Ambient souls** | 1px particle drifts up from bottom, 45–90s random interval, max 1 active | `[x]` | `capture-ambient__soul` |
| **Liquid void splash** | `clip-path: circle(0%)→circle(150%)`, 280ms cubic-bezier on hotkey open | `[x]` | CSS + desktop trigger |
| **Capture→Inbox transition** | Void slides left, inbox from right, black lingers 80ms | `[ ]` | No route transition animation |
| **Inbox→Archive transition** | Background cross-fade `#000000→#080B14`, 400ms, cards stagger in 40ms | `[ ]` | No route transition animation |
| **Archive idle particles** | 40 canvas particles drifting up, pause on scroll | `[ ]` | Cosmos background is CSS; no JS particle system for archive idle |
| **Distill sequence beat-by-beat** | Full 5-step orchestration | `[~]` | Sheet rises, streams, buttons appear; white flash + height collapse partially done |
| **Weekly pattern card arrival** | Border draws top-to-bottom 600ms, content fades 200ms after | `[x]` | |
| **Note hover** | `#080B14→#0E1220` 150ms, faint left border transparent→`#2A2A2A` 150ms | `[~]` | Background transition on hover; faint left border not wired |
| **Task completion** | Checkbox white flash 150ms, text `#E8E8E8→#404040` 600ms, note drifts to bottom 1000ms | `[~]` | Strike-through done; no drift animation |
| **Question answered** | Badge fills: empty `?` → solid `#FFFFFF on #3A4A6B`, 300ms | `[~]` | Text label toggle; no badge fill animation |
| **Surface dismissal** | Tap: opacity 1→0, 400ms, gap closes 300ms | `[ ]` | No dismiss UI on surface |
| **Soul surface** | translateY(12px)→0 over 1200ms, shimmer trail | `[x]` | |
| **Cmd+K open** | Pill expands from centre, 200ms, placeholder fades at 100ms delay | `[~]` | Modal opens; no pill-from-centre animation |
| **Note aging (30d)** | Opacity 1.0→0.6 linear | `[x]` | |
| **Field view particle hover** | Expands 3px→12px ring, tooltip fades in | `[ ]` | Field view is cards not particles |
| **Sound design** | Field ambience (off by default), distill chime, silence on soul/weekly | `[ ]` | Toggle exists in settings; no audio implementation |

---

## 06 / AI STACK

| Task | Required Model | Status |
|---|---|---|
| First-pass | claude-haiku-4-5 | `[x]` | Multi-provider: Anthropic / OpenAI / Google |
| Distill (all modes) | claude-haiku-4-5 or gpt-4o-mini | `[x]` | |
| Comparative distill | claude-haiku-4-5 | `[~]` | API supports it; no multi-select UI |
| Weekly pattern | claude-haiku-4-5 | `[x]` | |
| Embeddings | text-embedding-3-small | `[~]` | Using Gemini `text-embedding-004` (768-dim) not OpenAI 3-small (1536-dim). Schema says 1536; mismatch. |
| Voice | Whisper API | `[x]` | |
| Soul surfacing | pgvector only (no AI) | `[x]` | |
| Semantic search | one embedding call | `[x]` | |
| Prompt caching | Anthropic `cache_control` flag | `[ ]` | Not implemented |

---

## 07 / TECHNICAL ARCHITECTURE

| Layer | Required | Status |
|---|---|---|
| Frontend | Next.js App Router | `[x]` | Next.js 16.2.2 |
| Desktop | Tauri v2, global hotkey, ~8MB | `[~]` | Electron used instead of Tauri v2 |
| Styling | Tailwind CSS + shadcn/ui | `[~]` | Tailwind v4 used; shadcn not used — custom CSS |
| Backend | Next.js API routes + Inngest | `[x]` | |
| Database | Supabase PostgreSQL + pgvector | `[x]` | |
| Auth | Supabase Auth, email + Google OAuth, .edu discount | `[x]` | |
| AI | Anthropic primary, OpenAI secondary | `[x]` | Multi-provider abstraction |
| Jobs | Inngest | `[x]` | |
| Payments | Stripe | `[x]` | |
| Hosting | Vercel + Railway (Inngest) | `[ ]` | Not deployed |
| PWA manifest | 'Add to Home Screen' | `[x]` | `public/manifest.json` exists |
| IndexedDB offline buffer | Local queue before Supabase sync | `[x]` | |

### Core Data Model

| Table/Column | Required | Status |
|---|---|---|
| `notes` — all required columns | `[x]` | `id, user_id, raw_content, distilled_content, distilled_v1, type_tag, embedding, capture_hour, source_note_ids, share_token, reaction_emoji, task_completed_at, question_answered_at, split_dismissed, aging_dismissed, created_at, last_edited_at, distilled_at, archived_at, cleared_at, aging_warned_at, thread_parent_id` |
| `surfaces` table | `[x]` | All columns present |
| `weekly_digests` table | `[x]` | |
| `note_connections` table | `[x]` | |
| `imports` table | `[x]` | |
| `note_reactions` table | `[x]` | (also `reaction_emoji` on notes directly) |
| `semantic_search` RPC | `[x]` | pgvector cosine similarity |
| `find_soul_match` RPC | `[x]` | |

---

## 08 / MONETISATION

| Feature | Status |
|---|---|
| Free tier: full capture (text + voice + image) | `[x]` |
| Free tier: AI first-pass + single-line surface | `[x]` |
| Free tier: soul surfacing | `[x]` |
| Free tier: manual distill — 30 notes/month | `[~]` | Gate is 10 distills/week not 30/month |
| Free tier: 7-day note history | `[ ]` | No history truncation enforced for free users |
| Free tier: semantic search (Cmd+K) | `[x]` |
| Free tier: note reactions | `[x]` |
| Paid: unlimited distill, all modes | `[x]` |
| Paid: unlimited history + aging visual | `[x]` |
| Paid: weekly pattern digest | `[x]` | (blurred for free) |
| Paid: archive query mode | `[x]` |
| Paid: timeline view + field view | `[~]` | Both exist but field view is partial |
| Paid: comparative distillation | `[~]` | API done; no UI |
| Paid: re-distillation with current context | `[ ]` | |
| Paid: archive export (markdown/PDF) | `[~]` | Markdown done; PDF not done |
| Paid: shareable note links | `[x]` |
| Paid: Tauri desktop + global hotkey | `[~]` | Electron used; hotkey works |
| Paid: junk drawer import | `[x]` |
| Pricing: $7/mo, $48/yr, $4/mo .edu | `[x]` | Stripe plans configured |
| Conversion mechanic: blurred digest after 14 days | `[x]` | |

---

## 09 / BUILD PLAN TIMELINE STATUS

| Week | Deliverable | Status |
|---|---|---|
| 1–2 | Next.js + Supabase + auth, note CRUD, capture void + text-settling | `[x]` |
| 3–4 | Voice (Whisper), image paste, type-tags, Cmd+H history, PWA, IndexedDB | `[x]` |
| 5–6 | Inngest queue, first-pass pipeline, surface rendering, soul surfacing | `[x]` |
| 7–8 | Distill button, all modes, full animation sequence | `[~]` |
| 9–10 | Auto-clearing + aging visual, archive cosmic mode + particles, note threading | `[~]` |
| 11–12 | Weekly pattern cron + card animation, Stripe, paid gates, Cmd+K + temporal filter | `[~]` |
| 13 | Archive query mode, timeline view, reactions, export, shareable links | `[~]` |
| 14 | Tauri v2 + global hotkey + liquid void splash, custom cursor, sound, QA, launch | `[ ]` |

---

## OUTSTANDING — PRIORITY ORDER

Items not yet built, ordered by product impact:

1. **Surface dismissal** — tap to dismiss, opacity 1→0 400ms, gap closes — currently surfaces cannot be dismissed from the inbox
2. **`/task` `/q` `/idea` slash-commands** in capture — key capture UX from §4.1
3. **Streaming distill** — true `ReadableStream` so characters appear as they arrive, not after full response
4. **Auto-archive at 37d with actual AI distillation** — current cron archives raw; should call distill first
5. **Inline Distill/Keep actions on 30-day aging pill** — currently just a warning; brief requires two inline options
6. **Soul surface link** — '→ see original, [date]' below soul surface in `#3A4A6B`
7. **Question `?` badge in `#3A4A6B`** — currently text label; brief specifies faint badge style
8. **Unanswered question surfacing at 7 days** — Inngest cron or query not implemented
9. **Evidence excerpts in weekly digest card** — `evidence_note_ids` stored but not rendered
10. **Comparative distillation UI** — multi-select in inbox/archive (API is ready)
11. **Re-distillation from archive with 30-day context** — §4.4 named feature
12. **Archive export grouped by type_tag** — currently by date
13. **Archive idle JS particle system** — brief specifies 40 animated canvas particles; current cosmos is CSS-only
14. **Route transition animations** — capture→inbox, inbox→archive cross-fades
15. **Field view as true canvas with particles, clusters, constellation lines** — currently card-based
16. **Lecture-note same-day auto-connection** — `note_connections` table exists; logic not wired
17. **Import void animation** ('47 thoughts arriving...')
18. **PDF archive export**
19. **Prompt caching** on Anthropic first-pass system prompt
20. **Temporal search date-syntax parsing** in Cmd+K
21. **Sound design** — field ambience audio, distill chime (toggle exists; no audio)
22. **Migrate to Tauri v2** from Electron (per brief §03)
23. **Embedding dimension fix** — brief specifies 1536-dim (OpenAI text-embedding-3-small); Gemini produces 768-dim; schema says 1536
24. **Deployment** — Vercel + Railway

---

*This file is the canonical build tracker. Update it as features land.*
