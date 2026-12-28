"use client";

import React, { useEffect, useMemo, useState } from "react";
import { SearchableSelect, type SelectOption } from "./SearchableSelect";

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

  const options = useMemo<SelectOption[]>(() => {
    const list: SelectOption[] = cities.map((city) => ({
      value: city.name_ar,
      label: city.name_ar,
      sublabel: city.region_ar || undefined,
    }));
    if (value && !cities.some((c) => c.name_ar === value)) {
      list.unshift({ value, label: value });
    }
    return list;
  }, [cities, value]);

  return (
    <SearchableSelect
      value={value}
      onChange={(val) => onChange(val)}
      options={options}
      required={required}
      disabled={disabled}
      placeholder={placeholder}
      searchPlaceholder="ابحث عن المدينة..."
      emptyText="لا توجد مدينة مطابقة"
      className={className}
    />
  );
}
