export type Category = "streetlight" | "garbage" | "road_damage";
export const CATEGORIES: Category[] = ["streetlight", "garbage", "road_damage"];

export type Status = "routed" | "follow_up_pending" | "escalated" | "resolved";

export type ChannelType = "whatsapp" | "portal" | "tollfree" | "zonal_officer" | "helpline";

export interface Channel {
  type: ChannelType;
  label: string;        // Hindi label shown to the citizen
  target: string;       // number / URL from seed data ("" if not yet verified)
  href?: string;        // ready-to-open link (wa.me, tel:, https:)
  script?: string;      // pre-filled message or what to say on the call
  verified: boolean;    // false until checked against official sources
}

export interface Area {
  ward: string;
  wardName: string;
  zone: string;
  zoneName: string;
}

export interface FollowUpQuestion {
  key: "duration" | "landmark" | "detail";
  question: string;
}

export interface Understanding {
  category: Category | null;
  confidence: number;
  department: string | null;
  followUps: FollowUpQuestion[];
  duration?: string;
  landmark?: string;
  summary?: string;
  mode: "llm" | "basic";
}

export interface ComplaintEvent {
  type: "created" | "merged" | "followup_asked" | "followup_yes" | "followup_no" | "escalated" | "resolved";
  note: string | null;
  createdAt: string;
}

export interface Complaint {
  id: string;
  category: Category;
  department: string;
  description: string;
  landmark: string | null;
  lat: number;
  lng: number;
  ward: string;
  wardName: string;
  zone: string;
  zoneName: string;
  channels: Channel[];
  escalation: Channel[];
  status: Status;
  reportCount: number;
  priority: number;
  photo: string | null;
  createdAt: string;
  updatedAt: string;
}
