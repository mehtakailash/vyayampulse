import { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type WeightUnit = "kg" | "lbs";

const KG_TO_LBS = 2.20462;
const STORAGE_KEY = "weight_unit";

export function useWeightUnit() {
  const [unit, setUnit] = useState<WeightUnit>("kg");

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(v => {
      if (v === "kg" || v === "lbs") setUnit(v);
    });
  }, []);

  const toggle = async () => {
    const next: WeightUnit = unit === "kg" ? "lbs" : "kg";
    setUnit(next);
    await AsyncStorage.setItem(STORAGE_KEY, next);
  };

  const fromKg = (kg: number): number =>
    unit === "lbs" ? Math.round(kg * KG_TO_LBS * 10) / 10 : kg;

  const toKg = (val: number): number =>
    unit === "lbs" ? Math.round((val / KG_TO_LBS) * 10) / 10 : val;

  const fmt = (kg: number): string => `${fromKg(kg)} ${unit}`;

  return { unit, toggle, fromKg, toKg, fmt };
}
