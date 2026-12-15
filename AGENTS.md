<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

---

## Project Standards (Dogollab)

### UI & Visual Polish
- **Minimal & Clean Aesthetic:** Aim for a calm, Notion/Linear-inspired interface—generous whitespace, crisp `1px` borders, subtle neutral surfaces, high-contrast typography, and clear visual hierarchy. Avoid cluttered toolbars, heavy shadows, or unnecessary chrome.
- **Smooth Scrolling (Lenis):** Use `lenis` in a lightweight client provider for smooth page scrolling across the app. Ensure inner scrollable containers (like modals or editor regions if overflowed) use `data-lenis-prevent` so native scroll and cursor selection inside the Tiptap editor never feel laggy or hijacked.
- **Subtle Animations:** Add tasteful, fast micro-interactions (`150ms–250ms`, ease-out) for hover states, modal entrances, dropdowns, toast feedback, and save-status transitions. Prefer lightweight CSS transitions/Tailwind animations (or minimal Framer Motion) and respect `prefers-reduced-motion`. Never add distracting or slow animations.
- **Responsive & Accessible:** Ensure keyboard focus states, clear loading/empty/error states, and clean layouts on both desktop and smaller viewports.

### Backend & API Architecture
- **Small, Simple Functions Only:** Keep every function focused on a single responsibility. No monolithic handlers or deeply nested conditionals—use early returns and guard clauses.
- **Thin Route Handlers:** API routes (`src/app/api/**`) should only parse input, validate with Zod, call a pure helper/service function in `src/lib/`, and return a structured `NextResponse`.
- **Optimized Queries:** Only `select` or `include` fields the UI actually needs in Prisma queries. Avoid N+1 queries and redundant round trips to Postgres.
- **Consistent Error Handling:** Return predictable HTTP status codes (`400`, `401`, `403`, `404`, `500`) with clean `{ error: string }` JSON payloads. Never leak raw stack traces or database internals to the client.

### General Code Quality
- **Strict TypeScript:** Avoid `any`. Share clean types between API responses and UI components.
- **Zero Bloat:** Do not introduce heavy dependencies when a small utility or native API will do. Keep code readable, modular, and easy to test with Vitest.