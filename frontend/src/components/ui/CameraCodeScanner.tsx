"use client";

import React, { useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

interface CameraCodeScannerProps {
  onDetected: (code: string) => void;
  onClose: () => void;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => {
      detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
    };
  }
}

export function CameraCodeScanner({ onDetected, onClose }: CameraCodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("جاري تشغيل الكاميرا...");

  useEffect(() => {
    let active = true;
    let timerId: number | null = null;

    const stopStream = () => {
      if (timerId !== null) {
        window.clearInterval(timerId);
        timerId = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };

    async function start() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setError("المتصفح لا يدعم الوصول للكاميرا. يمكنك استخدام قارئ الباركود الخارجي أو الإدخال اليدوي.");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }

        if (!window.BarcodeDetector) {
          setError(
            "الكاميرا تعمل لكن هذا المتصفح لا يدعم قراءة الباركود المدمجة (BarcodeDetector). استخدم Chrome على الجوال أو قارئ الباركود الخارجي."
          );
          return;
        }

        const detector = new window.BarcodeDetector({
          formats: ["qr_code", "code_128", "code_39", "pdf417", "ean_13", "ean_8"],
        });
        setStatus("وجّه الكاميرا نحو رمز QR أو باركود البطاقة أو الهوية/الإقامة");

        timerId = window.setInterval(async () => {
          if (!active || !videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            const raw = barcodes.find((b) => b.rawValue && b.rawValue.trim() !== "")?.rawValue?.trim();
            if (raw) {
              stopStream();
              onDetected(raw);
            }
          } catch {
            // ignore transient frame errors
          }
        }, 250);
      } catch {
        setError("تعذّر الوصول للكاميرا. تأكد من منح إذن الكاميرا في المتصفح أو استخدم الإدخال اليدوي.");
      }
    }

    void start();
    return () => {
      active = false;
      stopStream();
    };
  }, [onDetected]);

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="مسح الكود بالكاميرا"
    >
      <div className="w-full max-w-md bg-surface rounded-card border border-line shadow-xl overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-line">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Camera className="w-4 h-4 text-brand" />
            <span>مسح QR / باركود بالكاميرا</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-control text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="relative aspect-[4/3] w-full rounded-control overflow-hidden bg-slate-950 border border-line">
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
            <div className="pointer-events-none absolute inset-6 border-2 border-white/75 rounded-lg" />
          </div>

          {error ? (
            <div className="p-3 rounded-control bg-danger-soft border border-danger/25 text-danger text-xs leading-relaxed">
              {error}
            </div>
          ) : (
            <p className="text-xs text-ink-muted text-center">{status}</p>
          )}
        </div>
      </div>
    </div>
  );
}
