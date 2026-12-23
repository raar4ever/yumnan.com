"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";

interface CameraCodeScannerProps {
  onDetected: (code: string) => void;
  onClose: () => void;
}

/**
 * Crash-proof cross-platform mobile camera QR & 1D/2D Barcode scanner (iOS Safari, Android Chrome, Desktop).
 * Uses an imperative detached child element for html5-qrcode so React never collides with DOM mutations
 * on close/unmount, and stops all MediaStream tracks safely even if closed mid-initialization.
 */
export function CameraCodeScanner({ onDetected, onClose }: CameraCodeScannerProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; getState?: () => number } | null>(null);
  const startedRef = useRef(false);
  const closingRef = useRef(false);
  const detectedRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("جاري تشغيل الكاميرا الخلفية...");

  const stopCameraSafely = useCallback(async () => {
    // 1. Immediately stop any live video MediaStream tracks in the container
    try {
      const host = hostRef.current;
      if (host) {
        const videos = host.querySelectorAll("video");
        videos.forEach((v) => {
          const stream = v.srcObject as MediaStream | null;
          if (stream) {
            stream.getTracks().forEach((t) => {
              try {
                t.stop();
              } catch {
                // ignore
              }
            });
            v.srcObject = null;
          }
        });
      }
    } catch {
      // ignore
    }

    // 2. Gracefully stop html5-qrcode ONLY if it actually started running
    const inst = scannerRef.current;
    scannerRef.current = null;
    if (inst && startedRef.current) {
      startedRef.current = false;
      try {
        const state = typeof inst.getState === "function" ? inst.getState() : 2;
        if (state === 2 || state === 3) {
          await inst.stop();
        }
      } catch {
        // swallow internal html5-qrcode stop errors
      }
    }
  }, []);

  const handleClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    void stopCameraSafely().finally(() => {
      onClose();
    });
  }, [onClose, stopCameraSafely]);

  useEffect(() => {
    let active = true;
    closingRef.current = false;
    detectedRef.current = false;
    startedRef.current = false;

    const host = hostRef.current;
    if (!host) return;

    // Create an imperative inner div that React does NOT reconcile
    const innerId = `yumnan-cam-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const innerDiv = document.createElement("div");
    innerDiv.id = innerId;
    innerDiv.style.width = "100%";
    host.appendChild(innerDiv);

    async function startScanner() {
      if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        if (active) {
          setError("المتصفح لا يدعم الوصول للكاميرا. استخدم قارئ الباركود الخارجي أو الإدخال اليدوي.");
        }
        return;
      }

      try {
        const mod = await import("html5-qrcode");
        if (!active || closingRef.current) return;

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

        const html5QrCode = new Html5Qrcode(innerId, {
          formatsToSupport,
          verbose: false,
        });
        scannerRef.current = html5QrCode;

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
            if (!clean || detectedRef.current || closingRef.current) return;
            detectedRef.current = true;
            closingRef.current = true;
            void stopCameraSafely().finally(() => {
              onDetected(clean);
            });
          },
          () => {
            // ignore per-frame decode miss
          }
        );

        startedRef.current = true;

        // If user already clicked close while start() was awaiting camera permission, stop immediately
        if (!active || closingRef.current) {
          void stopCameraSafely();
          return;
        }

        setStatus("وجّه الكاميرا نحو رمز QR أو باركود البطاقة أو الهوية/الإقامة");
      } catch {
        if (active && !closingRef.current) {
          setError("تعذّر تشغيل الكاميرا. تأكد من منح إذن الكاميرا في المتصفح (عبر HTTPS) أو استخدم الإدخال اليدوي.");
        }
      }
    }

    void startScanner();

    return () => {
      active = false;
      closingRef.current = true;
      void stopCameraSafely().finally(() => {
        try {
          if (innerDiv.parentNode) {
            innerDiv.parentNode.removeChild(innerDiv);
          }
        } catch {
          // ignore
        }
      });
    };
  }, [onDetected, stopCameraSafely]);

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
            onClick={handleClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-control text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div
            ref={hostRef}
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
