import seed from "@/data/seed/ranchi.json";
import { haversineMeters } from "@/lib/geo";
import { CATEGORY_HI } from "@/lib/i18n/hi";
import type { Area, Category, Channel } from "@/lib/types";
import type { CityAdapter, RouteInput, RouteResult } from "./index";

type SeedChannel = { label: string; target: string; verified: boolean };

const zoneById = new Map(seed.zones.map((z) => [z.id, z]));

function digits(target: string): string {
  return target.replace(/[^\d+]/g, "");
}

function handoffText(input: RouteInput, department: string): string {
  return [
    `शिकायत संख्या: ${input.id}`,
    `श्रेणी: ${CATEGORY_HI[input.category]}`,
    `विभाग: ${department}`,
    `क्षेत्र: ${input.area.wardName} (${input.area.ward}), ${input.area.zoneName}`,
    `स्थान: https://www.openstreetmap.org/?mlat=${input.lat.toFixed(5)}&mlon=${input.lng.toFixed(5)}#map=18/${input.lat.toFixed(5)}/${input.lng.toFixed(5)}`,
    `विवरण: ${input.description}`,
    `— जनसुनो AI द्वारा तैयार`,
  ].join("\n");
}

function whatsapp(c: SeedChannel, text: string): Channel {
  // Without a verified number, wa.me/?text opens WhatsApp's share picker.
  const number = digits(c.target).replace(/^\+/, "");
  const href = `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
  return { type: "whatsapp", label: c.label, target: c.target, verified: c.verified, href, script: text };
}

function phone(type: Channel["type"], c: SeedChannel, script: string): Channel {
  const href = c.target ? `tel:${digits(c.target)}` : undefined;
  return { type, label: c.label, target: c.target, verified: c.verified, href, script };
}

export const ranchiAdapter: CityAdapter = {
  city: seed.city,
  cityName: seed.cityName,
  idPrefix: seed.idPrefix,
  center: seed.center as [number, number],

  resolveArea(lat: number, lng: number): Area {
    // MVP: nearest demo-ward centroid. Swap for point-in-polygon on real ward GeoJSON.
    let best = seed.wards[0];
    let bestDist = Infinity;
    for (const w of seed.wards) {
      const d = haversineMeters(lat, lng, w.lat, w.lng);
      if (d < bestDist) {
        best = w;
        bestDist = d;
      }
    }
    const zone = zoneById.get(best.zone);
    return { ward: best.id, wardName: best.name, zone: best.zone, zoneName: zone?.name ?? best.zone };
  },

  departmentFor(category: Category): string {
    return seed.departments[category].name;
  },

  route(input: RouteInput): RouteResult {
    const department = this.departmentFor(input.category);
    const text = handoffText(input, department);
    const callScript = `नमस्ते, मैं ${input.area.wardName} क्षेत्र से ${CATEGORY_HI[input.category]} की शिकायत दर्ज करना चाहता/चाहती हूँ। जनसुनो शिकायत संख्या ${input.id}।`;

    const portal: Channel = {
      type: "portal",
      label: seed.channels.portal.label,
      target: seed.channels.portal.target,
      verified: seed.channels.portal.verified,
      href: seed.channels.portal.target || undefined,
      script: text,
    };

    const zone = zoneById.get(input.area.zone);
    const officer = zone?.officer ?? { label: "ज़ोनल अधिकारी", target: "", verified: false };
    const reminder = `${text}\n\nयह शिकायत ठीक नहीं हुई है — कृपया कार्रवाई करें। (रिमाइंडर)`;

    return {
      department,
      channels: [
        whatsapp(seed.channels.whatsapp, text),
        portal,
        phone("tollfree", seed.channels.tollfree, callScript),
      ],
      escalation: [
        { ...phone("zonal_officer", officer, reminder), label: officer.label },
        { ...phone("helpline", seed.channels.tollfree, reminder), label: `${seed.channels.tollfree.label} (एस्केलेशन)` },
      ],
    };
  },
};
