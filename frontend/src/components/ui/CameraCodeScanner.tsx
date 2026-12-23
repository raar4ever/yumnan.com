"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

interface CameraCodeScannerProps {
  onDetected: (code: string) => void;
  onClose: () => void;
}

/**
 * Cross-platform mobile camera QR & 1D/2D Barcode scanner (iOS Safari, Android Chrome, Desktop)
 * powered by html5-qrcode. Reads QR codes, Beneficiary Card barcodes (Code-39/128),
 * Pickup Codes, and Saudi National ID / Iqama barcodes (PDF417 / Code-128).
 */
export function CameraCodeScanner({ onDetected, onClose }: CameraCodeScannerProps) {
  const rawId = useId();
  const containerId = `yumnan-cam-${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;
  const detectedRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("جاري تشغيل الكاميرا الخلفية...");

  useEffect(() => {
    let active = true;
    let scannerInstance: { stop: () => Promise<void>; clear: () => void } | null = null;

    async function startScanner() {
      if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setError("المتصفح لا يدعم الوصول للكاميرا. استخدم قارئ الباركود الخارجي أو الإدخال اليدوي.");
        return;
      }

      try {
        const mod = await import("html5-qrcode");
        if (!active) return;

        const { Html5Qrcode, Html5QrcodeSupportedFormats } = mod;
        const formatsToSupport = [
          Html5QrcodeSupportedFormats.QR_CODE,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.PDF_417,
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.DATA_MATRIX,
          Html5QrcodeSupportedFormats.AZTEC,
        ];

        const html5QrCode = new Html5Qrcode(containerId, {
          formatsToSupport,
          verbose: false,
        });
        scannerInstance = html5QrCode;

        await html5QrCode.start(
          { facingMode: "environment" },
          {
            fps: 12,
            qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
              const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
              const size = Math.max(180, Math.floor(minEdge * 0.78));
              return { width: size, height: Math.floor(size * 0.72) };
            },
            aspectRatio: 1.333,
          },
          (decodedText: string) => {
            const clean = decodedText.trim();
            if (!clean || detectedRef.current) return;
            detectedRef.current = true;
            void html5QrCode
              .stop()
              .catch(() => undefined)
              .finally(() => {
                try {
                  html5QrCode.clear();
                } catch {
                  // ignore
                }
                onDetected(clean);
              });
          },
          () => {
            // ignore per-frame miss
          }
        );

        if (active) {
          setStatus("وجّه الكاميرا نحو رمز QR أو باركود البطاقة أو الهوية/الإقامة");
        }
      } catch {
        if (active) {
          setError("تعذّر تشغيل الكاميرا. تأكد من منح إذن الكاميرا في المتصفح (عبر HTTPS) أو استخدم الإدخال اليدوي.");
        }
      }
    }

    void startScanner();

    return () => {
      active = false;
      if (scannerInstance) {
        const inst = scannerInstance;
        scannerInstance = null;
        void inst
          .stop()
          .catch(() => undefined)
          .finally(() => {
            try {
              inst.clear();
            } catch {
              // ignore
            }
          });
      }
    };
  }, [containerId, onDetected]);

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/75 backdrop-blur-xs flex items-center justify-center p-4"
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
          <div
            id={containerId}
            className="w-full min-h-[260px] rounded-control overflow-hidden bg-slate-950 border border-line"
          />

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
