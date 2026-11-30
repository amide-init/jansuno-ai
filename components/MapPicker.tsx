"use client";
// Leaflet + OpenStreetMap (no key). Load via next/dynamic with ssr:false.
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

export interface LatLng {
  lat: number;
  lng: number;
}

interface Props {
  center: [number, number];
  value: LatLng | null;
  onChange: (p: LatLng) => void;
  existing?: { lat: number; lng: number; label: string }[];
}

export default function MapPicker({ center, value, onChange, existing = [] }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const pin = useRef<L.CircleMarker | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: true }).setView(value ? [value.lat, value.lng] : center, 14);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors",
    }).addTo(m);
    m.on("click", (e: L.LeafletMouseEvent) => onChangeRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      pin.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !value) return;
    if (!pin.current) {
      pin.current = L.circleMarker([value.lat, value.lng], {
        radius: 12, color: "#9a3412", weight: 3, fillColor: "#f97316", fillOpacity: 0.85,
      }).addTo(m);
    } else {
      pin.current.setLatLng([value.lat, value.lng]);
    }
    m.panTo([value.lat, value.lng]);
  }, [value]);

  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    for (const e of existing) {
      L.circleMarker([e.lat, e.lng], { radius: 7, color: "#1d4ed8", weight: 2, fillColor: "#60a5fa", fillOpacity: 0.7 })
        .bindTooltip(e.label)
        .addTo(g);
    }
  }, [existing]);

  return <div ref={el} className="h-72 w-full overflow-hidden rounded-2xl border border-[var(--line)]" role="application" aria-label="नक्शा — जगह चुनने के लिए टैप करें" />;
}
