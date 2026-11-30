// City adapters decide how a complaint is handed off. No government API is
// required: each adapter prepares the complaint for that city's existing channels.
import { getEnv } from "@/lib/env";
import type { Area, Category, Channel } from "@/lib/types";
import { ranchiAdapter } from "./ranchi";

export interface RouteInput {
  id: string;
  category: Category;
  description: string;
  lat: number;
  lng: number;
  area: Area;
}

export interface RouteResult {
  department: string;
  channels: Channel[];   // primary hand-off options, best first
  escalation: Channel[]; // used when follow-up says "not fixed"
}

export interface CityAdapter {
  city: string;
  cityName: string;
  idPrefix: string;
  center: [number, number];
  resolveArea(lat: number, lng: number): Area;
  departmentFor(category: Category): string;
  route(input: RouteInput): RouteResult;
}

const ADAPTERS: Record<string, CityAdapter> = {
  ranchi: ranchiAdapter,
};

export function getAdapter(city = getEnv().city): CityAdapter {
  return ADAPTERS[city] ?? ranchiAdapter;
}
