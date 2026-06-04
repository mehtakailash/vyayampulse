import { useState } from "react";

export type WeightUnit = "kg" | "lbs";

const KG_TO_LBS = 2.20462;
const STORAGE_KEY = "vyayampulse_weight_unit";

function readStored(): WeightUnit {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === "kg" || v === "lbs") return v;
  } catch {}
  return "kg";
}

export function useWeightUnit() {
  const [unit, setUnit] = useState<WeightUnit>(readStored);

  const toggle = () => {
    const next: WeightUnit = unit === "kg" ? "lbs" : "kg";
    setUnit(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch {}
  };

  const fromKg = (kg: number): number =>
    unit === "lbs" ? Math.round(kg * KG_TO_LBS * 10) / 10 : kg;

  const toKg = (val: number): number =>
    unit === "lbs" ? Math.round((val / KG_TO_LBS) * 10) / 10 : val;

  const fmt = (kg: number): string => `${fromKg(kg)} ${unit}`;

  return { unit, toggle, fromKg, toKg, fmt };
}
