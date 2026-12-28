"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { FileText, RefreshCw, Trash2, Upload } from "lucide-react";

interface DocumentUploadBoxProps {
  label: string;
  required?: boolean;
  files: File[];
  onChange: (files: File[]) => void;
  maxSizeMb?: number;
  error?: string | null;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DocumentUploadBox({
  label,
  required = false,
  files,
  onChange,
  maxSizeMb = 5,
  error,
}: DocumentUploadBoxProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const replaceIdxRef = useRef<number | null>(null);
  const maxBytes = maxSizeMb * 1024 * 1024;

  const previews = useMemo(
    () =>
      files.map((f) => ({
        file: f,
        isImage: f.type.startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(f.name),
        url: f.type.startsWith("image/") || /\.(jpe?g|png|webp)$/i.test(f.name) ? URL.createObjectURL(f) : null,
      })),
    [files]
  );

  useEffect(() => {
    return () => {
      previews.forEach((p) => {
        if (p.url) URL.revokeObjectURL(p.url);
      });
    };
  }, [previews]);

  const handlePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    if (picked.length === 0) return;

    const validFiles = picked.filter((f) => f.size <= maxBytes);
    if (validFiles.length === 0) return;

    if (replaceIdxRef.current !== null) {
      const idx = replaceIdxRef.current;
      replaceIdxRef.current = null;
      const next = [...files];
      next[idx] = validFiles[0];
      onChange(next);
    } else {
      onChange([...files, ...validFiles]);
    }
  };

  return (
    <div
      className={`p-3 rounded-control border bg-surface space-y-2.5 ${
        error ? "border-danger/60 bg-danger-soft/20" : "border-line"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <label className="block text-xs font-semibold text-ink">
            {label} {required ? <span className="text-danger">*</span> : <span className="text-ink-muted font-normal">(اختياري)</span>}
          </label>
          <p className="text-[11px] text-ink-muted mt-0.5">
            PDF أو صورة — الحد الأقصى {maxSizeMb} ميجابايت لكل ملف (يدعم أكثر من ملف)
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            replaceIdxRef.current = null;
            inputRef.current?.click();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-brand/10 text-brand text-xs font-semibold hover:bg-brand/15 cursor-pointer shrink-0"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{files.length > 0 ? "إضافة ملف آخر" : "رفع ملف"}</span>
        </button>
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.jpg,.jpeg,.png,.webp"
        onChange={handlePicked}
        className="hidden"
      />

      {previews.length > 0 && (
        <div className="space-y-2">
          {previews.map((item, idx) => (
            <div
              key={`${item.file.name}-${idx}`}
              className="flex items-center gap-2.5 p-2 rounded-control border border-line bg-surface-muted/50"
            >
              <div className="w-11 h-11 rounded border border-line bg-surface overflow-hidden flex items-center justify-center shrink-0">
                {item.isImage && item.url ? (
                  <img src={item.url} alt={item.file.name} className="w-full h-full object-cover" />
                ) : (
                  <FileText className="w-5 h-5 text-brand" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-ink break-all leading-snug" dir="ltr">
                  {item.file.name}
                </p>
                <p className="text-[11px] text-ink-muted font-mono">{formatFileSize(item.file.size)}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    replaceIdxRef.current = idx;
                    inputRef.current?.click();
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-line bg-surface text-[11px] font-medium text-ink-soft hover:text-brand cursor-pointer"
                  title="استبدال الملف"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>استبدال</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChange(files.filter((_, i) => i !== idx))}
                  className="p-1.5 rounded border border-line bg-surface text-danger hover:bg-danger-soft cursor-pointer"
                  aria-label="حذف الملف"
                  title="حذف الملف"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-[11px] font-medium text-danger">{error}</p>}
    </div>
  );
}
