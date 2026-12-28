"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../lib/api";
import type { SelectOption } from "../components/ui/SearchableSelect";

export interface ReferenceItem {
  id: number;
  tenant_id: number | null;
  list_type: string;
  code: string | null;
  name_ar: string;
  name_en: string | null;
  parent_value: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface WarehouseItem {
  id: number;
  code: string | null;
  name: string;
  city: string | null;
  location: string | null;
  manager_employee_id: number | null;
  manager?: { id: number; full_name: string } | null;
  status: "active" | "inactive";
}

export interface ProductItem {
  id: number;
  code: string;
  barcode: string | null;
  name: string;
  category_id: number | null;
  default_unit_id: number | null;
  category?: { id: number; name_ar: string } | null;
  default_unit?: { id: number; name_ar: string } | null;
  standard_value: number;
  track_expiry: boolean;
  is_active: boolean;
}

export interface SupplierItem {
  id: number;
  name: string;
  type: "supplier" | "workshop" | "both";
  phone: string | null;
  email: string | null;
  city: string | null;
  tax_number: string | null;
  notes: string | null;
  is_active: boolean;
}

export interface WaqfTenantItem {
  id: number;
  name: string;
  id_or_cr: string | null;
  phone: string | null;
  email: string | null;
}

export interface WaqfUnitItem {
  id: number;
  awqaf_asset_id: number;
  unit_code: string | null;
  unit_name: string;
  unit_type: string;
  annual_rent: number;
  status: "vacant" | "leased" | "maintenance";
  awqaf_asset?: { id: number; waqf_name: string } | null;
}

export interface MasterDataBootstrap {
  references: Record<string, ReferenceItem[]>;
  warehouses: WarehouseItem[];
  products: ProductItem[];
  suppliers: SupplierItem[];
  waqf_tenants: WaqfTenantItem[];
  waqf_units: WaqfUnitItem[];
  awqaf_assets: Array<{ id: number; waqf_name: string; waqf_deed_number: string | null }>;
  employees: Array<{ id: number; employee_code: string; full_name: string; job_title: string; department: string; status: string }>;
  users: Array<{ id: number; name: string; email: string; user_type: string; is_active: boolean }>;
  donors: Array<{ id: number; name: string; phone: string | null; donor_type: string | null }>;
  campaigns: Array<{ id: number; code: string; title: string; cost_center_id: number | null; status: string }>;
  cost_centers: Array<{ id: number; center_code: string; center_name: string; center_type: string | null }>;
  accounts: Array<{ id: number; account_code: string; account_name: string; account_type: string; level: number }>;
  board_members: Array<{ id: number; full_name: string; role_title: string | null }>;
  volunteers: Array<{ id: number; full_name: string; phone: string | null; email: string | null; status: string }>;
  roles: Array<{ id: number; name: string }>;
}

const EMPTY_DATA: MasterDataBootstrap = {
  references: {},
  warehouses: [],
  products: [],
  suppliers: [],
  waqf_tenants: [],
  waqf_units: [],
  awqaf_assets: [],
  employees: [],
  users: [],
  donors: [],
  campaigns: [],
  cost_centers: [],
  accounts: [],
  board_members: [],
  volunteers: [],
  roles: [],
};

export function useMasterData() {
  const [data, setData] = useState<MasterDataBootstrap>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ data?: MasterDataBootstrap }>("/tenant/master-data/bootstrap");
      if (res?.data) {
        setData({ ...EMPTY_DATA, ...res.data });
      }
    } catch {
      // keep existing state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const getReferenceOptions = useCallback(
    (listType: string, parentFilter?: string, valueBy: "id" | "name_ar" | "code" = "name_ar"): SelectOption[] => {
      const list = data.references[listType] || [];
      const filtered = parentFilter
        ? list.filter((r) => !r.parent_value || r.parent_value === parentFilter)
        : list;
      return filtered.map((r) => ({
        value: valueBy === "id" ? String(r.id) : valueBy === "code" ? (r.code || r.name_ar) : r.name_ar,
        label: r.name_ar,
        sublabel: r.parent_value || r.code || undefined,
      }));
    },
    [data.references]
  );

  const quickCreateReference = useCallback(
    async (
      listType: string,
      nameAr: string,
      parentValue?: string,
      valueBy: "id" | "name_ar" | "code" = "name_ar"
    ): Promise<SelectOption | null> => {
      const res = await apiRequest<{ data?: ReferenceItem }>("/tenant/master-data/references", {
        method: "POST",
        body: JSON.stringify({
          list_type: listType,
          name_ar: nameAr,
          parent_value: parentValue || null,
        }),
      });
      if (res?.data) {
        const created = res.data;
        setData((prev) => ({
          ...prev,
          references: {
            ...prev.references,
            [listType]: [...(prev.references[listType] || []), created],
          },
        }));
        return {
          value: valueBy === "id" ? String(created.id) : valueBy === "code" ? (created.code || created.name_ar) : created.name_ar,
          label: created.name_ar,
        };
      }
      return null;
    },
    []
  );

  return {
    data,
    loading,
    reload,
    getReferenceOptions,
    quickCreateReference,
  };
}
