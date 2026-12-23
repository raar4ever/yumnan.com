"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";

interface QrCodeImageProps {
  value: string;
  size?: number;
  className?: string;
  alt?: string;
}

export function QrCodeImage({ value, size = 180, className = "", alt = "QR Code" }: QrCodeImageProps) {
  const [dataUrl, setDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    if (!value) {
      setDataUrl("");
      return;
    }
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      color: { dark: "#0f172a", light: "#ffffff" },
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-control border border-line bg-surface-muted flex items-center justify-center text-2xs text-ink-muted ${className}`}
      >
        QR
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={alt}
      width={size}
      height={size}
      className={`rounded-control border border-line bg-white p-1.5 ${className}`}
    />
  );
}

export async function generateQrDataUrl(value: string, width = 512): Promise<string> {
  return QRCode.toDataURL(value, {
    width,
    margin: 2,
    color: { dark: "#0f172a", light: "#ffffff" },
    errorCorrectionLevel: "H",
  });
}

export async function downloadQrPng(value: string, filename = "yumnan-qr.png"): Promise<void> {
  const url = await generateQrDataUrl(value, 768);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
