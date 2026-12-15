# Dogollab

A lightweight collaborative document editor inspired by Google Docs, built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma 7** on **Neon Lakebase Postgres**, **Auth.js v5 (Google OAuth)**, **Tiptap**, and **Vitest**.

## Features

- **Google OAuth Authentication**: Sign in with Google via Auth.js v5 (`next-auth@beta`) at `/login`. All workspace pages (`/dashboard`, `/docs/[id]`) and document/user API endpoints require an authenticated session.
- **Document Dashboard (`/dashboard`)**: Title search across **My Documents** and **Shared With Me**, relative update timestamps, owner attribution, and `Owner` / `Editor` / `Viewer` badges.
- **Rich Text Editor (`/docs/[id]`)**: Tiptap editor with grouped toolbar (Bold, Italic, Underline, H1, H2, Bullet List, Numbered List), inline title editing, 800ms debounced autosave (`Saving...` / `Saved` / `Error`), live word & character counts, and toast feedback.
- **Role-Based Access Control**:
  - `OWNER`: Full read, write, share/revoke, and delete access.
  - `EDITOR`: Read and write access.
  - `VIEWER`: Read-only access (`editable: false` and `"View only"` badge; `PATCH` returns `403`).
- **File Import**: Drag-and-drop or browse `.txt`, `.md`, and `.docx` files (max **2MB**) into editable Dogollab documents.

## Supported File Types for Import

| Extension | Conversion Method | Max Size |
| --- | --- | --- |
| `.txt` | Escaped & wrapped line-by-line in `<p>` tags | 2MB |
| `.md` | Parsed to HTML using `marked` | 2MB |
| `.docx` | Converted to HTML using `mammoth` | 2MB |

## Local Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment**

   Ensure `.env` (or `.env.local`) defines your Neon Postgres connection string and Google OAuth credentials:

   ```env
   DATABASE_URL="postgresql://..."

   AUTH_SECRET="your-random-secret"
   AUTH_TRUST_HOST=true
   AUTH_GOOGLE_ID="your-google-oauth-client-id"
   AUTH_GOOGLE_SECRET="your-google-oauth-client-secret"
   ```

3. **Push schema, generate Prisma Client, and seed initial users/sample doc**

   ```bash
   npx prisma db push
   npx prisma generate
   npx tsx prisma/seed.ts
   ```

4. **Run tests & build**

   ```bash
   npm test
   npm run build
   ```

5. **Start the app**

   ```bash
   npm run dev
   # or after build:
   npm run start
   ```

## Architecture & Tradeoffs

- **Auth.js v5 JWT sessions with strict server enforcement**: Authenticated Google users are upserted into Postgres `User` rows and attached via `session.user.id`. `src/lib/current-user.ts` enforces session validation across protected routes (`/dashboard`, `/docs/[id]`) and all `/api/documents*` and `/api/users` handlers without fallback impersonation.
- **Debounced autosave (800ms) over WebSocket CRDTs**: Persisting updates via debounced `PATCH /api/documents/[id]` requests with Prisma on Neon Postgres keeps the stack serverless-friendly and avoids running stateful Yjs/WebSocket sync servers, at the cost of last-write-wins instead of character-level real-time co-editing.
- **HTML document storage over ProseMirror JSON**: Storing document bodies as HTML enables seamless round-tripping with Tiptap as well as fast, single-step imports from `.md` (`marked`), `.docx` (`mammoth`), and `.txt` without maintaining custom AST converters.
- **Prisma 7 with `@prisma/adapter-pg` and `pg.Pool`**: Using the Neon pooled `DATABASE_URL` through `PrismaPg` and a `globalThis` singleton avoids connection exhaustion across Next.js hot reloads and serverless route invocations.

## Scalability & System Design

- **Modular Monolith Layering (`src/services/`)**: Route handlers stay thin (auth check → Zod validation → rate limit → service call → HTTP response), while domain logic lives in focused modules (`document.service.ts`, `share.service.ts`, `import.service.ts`, `user.service.ts`).
- **Optimistic Concurrency Control (OCC)**: `Document.version` increments atomically on every update. `PATCH /api/documents/[id]` checks `expectedVersion` via an atomic `updateMany` compare-and-swap and returns `409 Conflict` (`VERSION_CONFLICT`) when stale, prompting the editor's non-blocking reload banner.
- **Composite Indexes & Cursor Pagination**: `Document` indexes `(ownerId, updatedAt DESC)` and `DocumentShare` indexes `(userId)` and `(documentId)`. `GET /api/documents` supports `?cursor=<id>&limit=<n>` pagination returning `nextCursor`.
- **Boundary Hardening**: Document content is sanitized via `sanitize-html` (`src/lib/sanitize.ts`) on both saves and imports. Write-heavy endpoints (`POST /api/documents` and `POST /api/documents/import`) are protected by a pluggable `RateLimiter` (`src/lib/rate-limit.ts`), ready to swap from in-memory sliding windows to Redis/Upstash in multi-instance deployments.
- **Domain Event Seam (`src/lib/events.ts`)**: `emitDomainEvent` logs structured JSON events (`document.created`, `document.updated`, `document.deleted`, `document.imported`, `document.shared`) as a clean integration seam for queues, WebSocket brokers, or audit logs.
