"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Crosshair, ExternalLink, MapPin, Move } from "lucide-react";

interface LocationPinPickerProps {
  lat: number | null;
  lng: number | null;
  city?: string;
  confirmed?: boolean;
  onConfirmChange?: (confirmed: boolean) => void;
  onChange: (lat: number, lng: number) => void;
}

const DEFAULT_RIYADH = { lat: 24.7136, lng: 46.6753 };

const SAUDI_CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  الرياض: { lat: 24.7136, lng: 46.6753 },
  جدة: { lat: 21.4858, lng: 39.1925 },
  "مكة المكرمة": { lat: 21.3891, lng: 39.8579 },
  "المدينة المنورة": { lat: 24.5247, lng: 39.5692 },
  الدمام: { lat: 26.4207, lng: 50.0888 },
  الخبر: { lat: 26.2172, lng: 50.1971 },
  الظهران: { lat: 26.2361, lng: 50.0393 },
  الأحساء: { lat: 25.3833, lng: 49.5833 },
  الهفوف: { lat: 25.3833, lng: 49.5833 },
  الطائف: { lat: 21.2703, lng: 40.4158 },
  بريدة: { lat: 26.326, lng: 43.975 },
  عنيزة: { lat: 26.0844, lng: 43.9936 },
  تبوك: { lat: 28.3838, lng: 36.555 },
  أبها: { lat: 18.2164, lng: 42.5053 },
  "خميس مشيط": { lat: 18.3093, lng: 42.7662 },
  حائل: { lat: 27.5114, lng: 41.7208 },
  نجران: { lat: 17.565, lng: 44.2289 },
  جازان: { lat: 16.8892, lng: 42.5511 },
  الباحة: { lat: 20.0129, lng: 41.4677 },
  سكاكا: { lat: 29.9697, lng: 40.2064 },
  عرعر: { lat: 30.9753, lng: 41.0381 },
  ينبع: { lat: 24.0895, lng: 38.0618 },
  الجبيل: { lat: 27.0174, lng: 49.6225 },
  "حفر الباطن": { lat: 28.4328, lng: 45.9708 },
  الخرج: { lat: 24.1556, lng: 47.312 },
  القطيف: { lat: 26.521, lng: 50.0245 },
};

export function LocationPinPicker({
  lat,
  lng,
  city,
  confirmed,
  onConfirmChange,
  onChange,
}: LocationPinPickerProps) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [mapsLinkInput, setMapsLinkInput] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [localConfirmed, setLocalConfirmed] = useState(false);

  const isConfirmed = confirmed !== undefined ? confirmed : localConfirmed;
  const setConfirmed = (v: boolean) => {
    setLocalConfirmed(v);
    onConfirmChange?.(v);
  };

  // Auto-center map to selected city when city changes and user hasn't explicitly confirmed a pin yet
  useEffect(() => {
    if (!city || isConfirmed) return;
    const coords = SAUDI_CITY_COORDS[city.trim()];
    if (coords) {
      onChange(coords.lat, coords.lng);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city]);

  const cityFallback = (city && SAUDI_CITY_COORDS[city.trim()]) || DEFAULT_RIYADH;
  const hasValidPin =
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    !(Math.abs(lat) < 0.001 && Math.abs(lng) < 0.001);
  const activeLat = hasValidPin ? lat : cityFallback.lat;
  const activeLng = hasValidPin ? lng : cityFallback.lng;
  const hasPin = hasValidPin;

  const handleUseMyLocation = () => {
    setGeoError(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError("المتصفح لا يدعم تحديد الموقع تلقائياً. يمكنك تحريك الدبوس أو استخدام الخيارات المتقدمة.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        onChange(Number(pos.coords.latitude.toFixed(6)), Number(pos.coords.longitude.toFixed(6)));
        setConfirmed(true);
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
    setConfirmed(false);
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
        setConfirmed(true);
      }
    }
  };

  // Closer zoom when confirmed or pinned, neighborhood zoom for city
  const delta = isConfirmed ? 0.0018 : 0.012;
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
          <span>موقع السكن على الخريطة (للجمعية والمندوب فقط)</span>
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

      {/* Live Map with Visible Pin Marker */}
      <div className="relative w-full h-56 rounded-control overflow-hidden border border-line bg-slate-100">
        <iframe
          key={`${activeLat},${activeLng},${delta}`}
          title="موقع السكن على الخريطة"
          src={osmEmbedUrl}
          className="w-full h-full border-0"
          loading="lazy"
        />
        {isConfirmed && (
          <div className="pointer-events-none absolute top-2 start-2 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-semibold flex items-center gap-1 shadow">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>تم تأكيد الدبوس</span>
          </div>
        )}
      </div>

      {/* Pin Fine-Tuning & Explicit Confirmation Controls */}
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

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onChange(activeLat, activeLng);
              setConfirmed(true);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control text-xs font-semibold cursor-pointer border transition-colors ${
              isConfirmed
                ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                : "bg-surface border-brand text-brand hover:bg-brand/5"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{isConfirmed ? "موقع السكن مؤكد" : "تأكيد موقع الدبوس"}</span>
          </button>
          <a
            href={externalUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-brand font-medium hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>خرائط Google</span>
          </a>
        </div>
      </div>

      {/* Advanced Raw Coordinates (Hidden by Default) */}
      <div className="pt-1 border-t border-line/70">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-muted hover:text-ink cursor-pointer"
        >
          {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>خيار متقدم: إدخال الإحداثيات أو لصق رابط خرائط Google</span>
        </button>

        {showAdvanced && (
          <div className="mt-2.5 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-ink-muted mb-0.5">خط العرض (Lat)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  dir="ltr"
                  value={hasPin ? activeLat.toFixed(6) : ""}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v) && v >= -90 && v <= 90) {
                      onChange(Number(v.toFixed(6)), activeLng);
                      setConfirmed(true);
                    }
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
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    if (!Number.isNaN(v) && v >= -180 && v <= 180) {
                      onChange(activeLat, Number(v.toFixed(6)));
                      setConfirmed(true);
                    }
                  }}
                  className="w-full px-3 py-1.5 rounded-control border border-line bg-surface font-mono text-xs text-start"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-ink-muted mb-0.5">أو الصق رابط خرائط Google</label>
              <input
                type="text"
                dir="ltr"
                value={mapsLinkInput}
                onChange={(e) => handlePasteMapsUrl(e.target.value)}
                className="w-full px-3 py-1.5 rounded-control border border-line bg-surface font-mono text-xs text-start"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
