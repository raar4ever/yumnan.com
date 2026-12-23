"use client";

import React, { useEffect, useState } from "react";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "https://api.yumnan.com/api/v1";

export interface SaudiCityItem {
  id: number;
  name_ar: string;
  name_en: string;
  region_ar: string;
}

let cachedCities: SaudiCityItem[] | null = null;
let pendingPromise: Promise<SaudiCityItem[]> | null = null;

async function loadCitiesFromApi(): Promise<SaudiCityItem[]> {
  if (cachedCities) return cachedCities;
  if (!pendingPromise) {
    pendingPromise = fetch(`${API_BASE}/public/cities`, {
      headers: { Accept: "application/json" },
    })
      .then((r) => r.json())
      .then((json) => {
        const list = Array.isArray(json?.data) ? (json.data as SaudiCityItem[]) : [];
        cachedCities = list;
        return list;
      })
      .catch(() => [])
      .finally(() => {
        pendingPromise = null;
      });
  }
  return pendingPromise;
}

interface CitySelectProps {
  value: string;
  onChange: (cityName: string) => void;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
}

export function CitySelect({
  value,
  onChange,
  required = false,
  disabled = false,
  className = "",
  placeholder = "اختر المدينة",
}: CitySelectProps) {
  const [cities, setCities] = useState<SaudiCityItem[]>(cachedCities || []);

  useEffect(() => {
    let active = true;
    if (!cachedCities) {
      loadCitiesFromApi().then((list) => {
        if (active) setCities(list);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  const hasCurrent = value && cities.some((c) => c.name_ar === value);

  return (
    <select
      value={value}
      required={required}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className={
        className ||
        "w-full h-10 px-3 rounded-control border border-line bg-surface text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
      }
    >
      <option value="">{placeholder}</option>
      {value && !hasCurrent && <option value={value}>{value}</option>}
      {cities.map((city) => (
        <option key={city.id} value={city.name_ar}>
          {city.name_ar}
        </option>
      ))}
    </select>
  );
}
