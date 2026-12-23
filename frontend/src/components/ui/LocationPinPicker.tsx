"use client";

import React, { useState } from "react";
import { Crosshair, ExternalLink, MapPin, Move } from "lucide-react";

interface LocationPinPickerProps {
  lat: number | null;
  lng: number | null;
  onChange: (lat: number, lng: number) => void;
}

const DEFAULT_RIYADH = { lat: 24.7136, lng: 46.6753 };

export function LocationPinPicker({ lat, lng, onChange }: LocationPinPickerProps) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [mapsLinkInput, setMapsLinkInput] = useState("");

  const activeLat = lat ?? DEFAULT_RIYADH.lat;
  const activeLng = lng ?? DEFAULT_RIYADH.lng;
  const hasPin = lat !== null && lng !== null;

  const handleUseMyLocation = () => {
    setGeoError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError("المتصفح لا يدعم تحديد الموقع تلقائياً. يمكنك تحريك الدبوس أو لصق رابط الموقع.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onChange(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6))
        );
      },
      () => {
        setLocating(false);
        setGeoError("تعذّر الحصول على موقعك الحالي. تأكد من السماح بإذن الموقع في المتصفح أو حرك الدبوس يدوياً.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const nudgePin = (dLat: number, dLng: number) => {
    const nextLat = Number((activeLat + dLat).toFixed(6));
    const nextLng = Number((activeLng + dLng).toFixed(6));
    onChange(nextLat, nextLng);
  };

  const handlePasteMapsUrl = (raw: string) => {
    setMapsLinkInput(raw);
    const match = raw.match(/(-?\d{1,2}\.\d+)[,\s]+(-?\d{1,3}\.\d+)/);
    if (match) {
      const parsedLat = Number(parseFloat(match[1]).toFixed(6));
      const parsedLng = Number(parseFloat(match[2]).toFixed(6));
      if (parsedLat >= -90 && parsedLat <= 90 && parsedLng >= -180 && parsedLng <= 180) {
        setGeoError(null);
        onChange(parsedLat, parsedLng);
      }
    }
  };

  const delta = 0.0018;
  const minLng = (activeLng - delta).toFixed(6);
  const minLat = (activeLat - delta).toFixed(6);
  const maxLng = (activeLng + delta).toFixed(6);
  const maxLat = (activeLat + delta).toFixed(6);
  const osmEmbedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${minLng}%2C${minLat}%2C${maxLng}%2C${maxLat}&layer=mapnik&marker=${activeLat.toFixed(6)}%2C${activeLng.toFixed(6)}`;
  const externalUrl = `https://www.google.com/maps?q=${activeLat.toFixed(6)},${activeLng.toFixed(6)}`;

  return (
    <div className="p-3.5 rounded-control bg-surface-muted border border-line space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-ink">
          <MapPin className="w-4 h-4 text-brand shrink-0" />
          <span>دبوس موقع السكن على الخريطة (للجمعية والمندوب فقط)</span>
        </div>
        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={locating}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-brand text-brand-fg text-xs font-semibold hover:bg-brand-hover cursor-pointer disabled:opacity-60"
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>{locating ? "جاري تحديد موقعك..." : "استخدم موقعي الحالي"}</span>
        </button>
      </div>

      {geoError && (
        <p className="text-xs text-danger bg-danger-soft border border-danger/25 rounded-control px-3 py-2">
          {geoError}
        </p>
      )}

      {/* Live OpenStreetMap Tiles with Visible Pin Marker (works across all mobile & desktop browsers without API key) */}
      <div className="relative w-full h-56 rounded-control overflow-hidden border border-line bg-slate-100">
        <iframe
          key={`${activeLat},${activeLng}`}
          title="موقع السكن على الخريطة"
          src={osmEmbedUrl}
          className="w-full h-full border-0"
          loading="lazy"
        />
        <div className="pointer-events-none absolute bottom-2 start-2 px-2 py-0.5 rounded bg-white/95 border border-line text-[10px] font-mono text-ink shadow-xs" dir="ltr">
          {activeLat.toFixed(6)}, {activeLng.toFixed(6)}
        </div>
      </div>

      {/* Pin Fine-Tuning Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="inline-flex items-center gap-1 text-ink-muted">
            <Move className="w-3.5 h-3.5" />
            <span>تحريك الدبوس:</span>
          </span>
          <button
            type="button"
            onClick={() => nudgePin(0.0006, 0)}
            className="px-2 py-1 rounded border border-line bg-surface hover:bg-line/40 font-medium cursor-pointer"
          >
            شمال ↑
          </button>
          <button
            type="button"
            onClick={() => nudgePin(-0.0006, 0)}
            className="px-2 py-1 rounded border border-line bg-surface hover:bg-line/40 font-medium cursor-pointer"
          >
            جنوب ↓
          </button>
          <button
            type="button"
            onClick={() => nudgePin(0, 0.0006)}
            className="px-2 py-1 rounded border border-line bg-surface hover:bg-line/40 font-medium cursor-pointer"
          >
            شرق →
          </button>
          <button
            type="button"
            onClick={() => nudgePin(0, -0.0006)}
            className="px-2 py-1 rounded border border-line bg-surface hover:bg-line/40 font-medium cursor-pointer"
          >
            غرب ←
          </button>
        </div>

        <a
          href={externalUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-brand font-medium hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>معاينة في خرائط Google</span>
        </a>
      </div>

      {/* Coordinates (2 full-width columns so digits never clip) & Google Maps Link Paste */}
      <div className="space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] text-ink-muted mb-0.5">خط العرض (Lat)</label>
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={hasPin ? activeLat.toFixed(6) : ""}
              placeholder="24.713600"
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (!Number.isNaN(v) && v >= -90 && v <= 90) onChange(Number(v.toFixed(6)), activeLng);
              }}
              className="w-full px-3 py-1.5 rounded-control border border-line bg-surface font-mono text-xs text-start"
            />
          </div>
          <div>
            <label className="block text-[11px] text-ink-muted mb-0.5">خط الطول (Lng)</label>
            <input
              type="text"
              inputMode="decimal"
              dir="ltr"
              value={hasPin ? activeLng.toFixed(6) : ""}
              placeholder="46.675300"
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                if (!Number.isNaN(v) && v >= -180 && v <= 180) onChange(activeLat, Number(v.toFixed(6)));
              }}
              className="w-full px-3 py-1.5 rounded-control border border-line bg-surface font-mono text-xs text-start"
            />
          </div>
        </div>
        <div>
          <label className="block text-[11px] text-ink-muted mb-0.5">أو الصق رابط خرائط Google أو الإحداثيات (مثال: 24.691100, 46.685300)</label>
          <input
            type="text"
            dir="ltr"
            value={mapsLinkInput}
            placeholder="https://maps.google.com/?q=24.691100,46.685300"
            onChange={(e) => handlePasteMapsUrl(e.target.value)}
            className="w-full px-3 py-1.5 rounded-control border border-line bg-surface font-mono text-xs text-start"
          />
        </div>
      </div>
    </div>
  );
}
