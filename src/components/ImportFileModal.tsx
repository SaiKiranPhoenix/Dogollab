"use client";

import { FileUp, X } from "lucide-react";
import { useRef, useState } from "react";
import { validateImportFile } from "@/lib/import-validation";

interface ImportFileModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (documentId: string) => void;
}

export function ImportFileModal({
  open,
  onClose,
  onImported,
}: ImportFileModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  if (!open) {
    return null;
  }

  function handleFilePicked(file: File | null) {
    setError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const validation = validateImportFile(file.name, file.size);
    if (!validation.ok) {
      setSelectedFile(null);
      setError(validation.error);
      return;
    }

    setSelectedFile(file);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedFile) {
      setError("Please select a .txt, .md, or .docx file to import.");
      return;
    }

    setUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch("/api/documents/import", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        document?: { id: string };
        error?: string;
      };

      if (!response.ok || !payload.document?.id) {
        setError(payload.error ?? "Failed to import file.");
        return;
      }

      const importedId = payload.document.id;
      setSelectedFile(null);
      onImported(importedId);
    } catch {
      setError("Network error while importing file.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="import-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Import File
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Supports .txt, .md, and .docx files (max 2MB)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close import modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFilePicked(e.dataTransfer.files?.[0] ?? null);
            }}
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center transition hover:border-blue-400 hover:bg-blue-50/40"
          >
            <FileUp className="h-8 w-8 text-blue-600" />
            <p className="mt-2 text-sm font-medium text-slate-800">
              {selectedFile
                ? selectedFile.name
                : "Click to choose a file or drag and drop"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {selectedFile
                ? `${(selectedFile.size / 1024).toFixed(1)} KB`
                : "Converts .txt, .md, or .docx straight into a Dogollab document"}
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".txt,.md,.docx"
              className="hidden"
              onChange={(event) => {
                handleFilePicked(event.target.files?.[0] ?? null);
              }}
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading ? "Importing..." : "Import Document"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
