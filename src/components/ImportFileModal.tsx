"use client";

import { FileText, FileUp, Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { validateImportFile } from "@/lib/import-validation";
import { useToast } from "./ToastProvider";

interface ImportFileModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (documentId: string, title: string) => void;
}

export function ImportFileModal({
  open,
  onClose,
  onImported,
}: ImportFileModalProps) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !uploading) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, uploading, onClose]);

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

  function handleClearFile() {
    setSelectedFile(null);
    setError(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedFile) {
      setError("Please select a .txt, .md, .docx, or .pdf file to import.");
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
        document?: { id: string; title?: string };
        error?: string;
      };

      if (!response.ok || !payload.document?.id) {
        setError(payload.error ?? "Failed to import file.");
        return;
      }

      const importedId = payload.document.id;
      const importedTitle = payload.document.title ?? selectedFile.name;
      handleClearFile();
      toast.success("File imported");
      onImported(importedId, importedTitle);
    } catch {
      setError("Network error while importing file.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div
      data-lenis-prevent
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="animate-modal-in w-full max-w-md rounded-2xl border border-[#E3E6F0] bg-white p-6 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="import-modal-title"
              className="text-base font-semibold text-[#0E152B]"
            >
              Import File
            </h2>
            <p className="mt-1 text-sm text-[#5B6275]">
              Supports .txt, .md, .docx (max 2MB) &amp; .pdf (max 10MB)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            aria-label="Close import modal"
            className="rounded-lg p-1.5 text-[#5B6275] transition-colors duration-150 hover:bg-neutral-100 hover:text-[#0E152B] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
            onDragEnter={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              handleFilePicked(e.dataTransfer.files?.[0] ?? null);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-8 text-center transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-[#625efd]/30 ${
              isDragging
                ? "border-[#625efd] bg-[#625efd]/5"
                : "border-[#D1D5DB] bg-[#F7F8FC] hover:border-[#9CA3AF] hover:bg-neutral-100/60"
            }`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#E3E6F0] bg-white text-[#625efd]">
              <FileUp className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-medium text-[#0E152B]">
              {isDragging
                ? "Drop file to import"
                : "Drop a file here, or click to browse"}
            </p>
            <p className="mt-1 text-xs text-[#5B6275]">
              Supports .txt, .md, .docx (2MB), and .pdf (10MB)
            </p>
            <input
              ref={inputRef}
              type="file"
              accept=".txt,.md,.docx,.pdf"
              className="hidden"
              onChange={(event) => {
                handleFilePicked(event.target.files?.[0] ?? null);
              }}
            />
          </div>

          {selectedFile && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E3E6F0] bg-[#F7F8FC] px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <FileText className="h-4 w-4 shrink-0 text-[#625efd]" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#0E152B]">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-[#5B6275]">
                    {(selectedFile.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClearFile}
                disabled={uploading}
                aria-label="Remove selected file"
                className="rounded-md p-1 text-[#5B6275] transition-colors duration-150 hover:bg-neutral-200/70 hover:text-[#0E152B] disabled:opacity-50"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="rounded-lg border border-[#E3E6F0] bg-white px-3.5 py-2 text-sm font-medium text-[#0E152B] transition-colors duration-150 hover:bg-neutral-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#625efd] px-3.5 py-2 text-sm font-medium text-white shadow-xs shadow-[#625efd]/25 transition-colors duration-150 hover:bg-[#514ce8] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {uploading ? "Importing..." : "Import Document"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
