# Dogollab

A lightweight collaborative document editor inspired by Google Docs, built for the **Ajaia Full Stack Product Engineer** assignment.

- **Live Demo:** `https://dogollab.vercel.app` *(replace with your Vercel URL)*
- **Health Check:** `https://dogollab.vercel.app/api/health`
- **Stack:** Next.js (App Router) · TypeScript · Tailwind CSS · Tiptap · Prisma 7 · Neon PostgreSQL · Vitest · Vercel

---

## Quick Reviewer Walkthrough (60 Seconds)

No sign-up required. Use the **`Acting as`** switcher in the top navigation bar to test multi-user workflows immediately:

1. **Create & Format (`Alice`)**: Click **+ New Document**, rename the title inline, apply **Bold, Italic, Underline, H1/H2, and Bullet/Numbered Lists**, wait for the `"Saved"` indicator, and refresh the page to confirm persistence.
2. **Import a File (`Alice`)**: Click **Import File** and upload any `.txt`, `.md`, or `.docx` file (up to 2MB) to convert it into an editable document. Uploading an unsupported type shows a clear validation error.
3. **Test Sharing & Permissions (`Alice` → `Bob` / `Charlie`)**: Open a document as **Alice**, click **Share**, and grant **Charlie** `Viewer` access (or **Bob** `Editor` access). Switch the top-bar user to **Charlie** to see the document appear under **Shared With Me** in read-only mode (`View only` badge, editing disabled, `PATCH` blocked with `403`).

---

## Core Capabilities Implemented

### 1. Document Creation & Rich-Text Editing
- Create, rename (inline), edit, delete, and reopen documents from the dashboard (`/`) and editor (`/docs/[id]`).
- Built on **Tiptap** with a focused formatting toolbar: **Bold**, **Italic**, **Underline**, **H1 / H2 Headings**, **Bullet List**, and **Numbered List**.
- **800ms debounced autosave** with explicit `Saving...` / `Saved` / `Error` status feedback.

### 2. File Upload & Document Import
- Upload a file directly into the workflow to create a new editable document titled after the filename.
- Client-side and server-side validation for file extension and size limit.

| Supported Extension | Conversion Method | Max Size |
| :--- | :--- | :--- |
| `.txt` | HTML-escaped and wrapped line-by-line in `<p>` tags | 2 MB |
| `.md` | Parsed to HTML via `marked` | 2 MB |
| `.docx` | Converted to HTML via `mammoth` | 2 MB |

*Unsupported file types and files over 2 MB are rejected with clear UI feedback and a `400` API response.*

### 3. Sharing & Access Control
- Clear visual separation on the dashboard between **My Documents** and **Shared With Me** (displaying owner attribution and `Editor` / `Viewer` badges).
- Server-enforced role checks on every document and share API route:
  - **`OWNER`**: Read, edit, rename, share/revoke collaborators, and delete.
  - **`EDITOR`**: Read, edit, and rename (cannot delete or manage sharing).
  - **`VIEWER`**: Read-only (`editable: false` in the editor UI; `PATCH` / `DELETE` return `403`).

### 4. Persistence
- Full relational persistence in **Neon PostgreSQL** via **Prisma 7** (`User`, `Document`, `DocumentShare` models with cascade deletes and unique `(documentId, userId)` constraints).
- Formatting, document structure, ownership, and sharing state persist across page refreshes and serverless deployments.

---

## Local Setup & Run Instructions

### Prerequisites
- Node.js 20+
- A PostgreSQL connection string (e.g., Neon Postgres)

### Steps

1. **Install dependencies**
   ```bash
   npm install