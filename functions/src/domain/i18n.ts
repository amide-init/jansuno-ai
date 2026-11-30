// All Hindi user-facing strings and spoken prompts live here.
import type { Category, Status } from "./types";

export const CATEGORY_HI: Record<Category, string> = {
  streetlight: "स्ट्रीट लाइट",
  garbage: "कूड़ा / कचरा",
  road_damage: "सड़क / गड्ढा",
};

export const CATEGORY_EMOJI: Record<Category, string> = {
  streetlight: "💡",
  garbage: "🗑️",
  road_damage: "🚧",
};

export const STATUS_HI: Record<Status, string> = {
  routed: "विभाग को भेजी गई",
  follow_up_pending: "पुष्टि बाकी",
  escalated: "आगे बढ़ाई गई (एस्केलेट)",
  resolved: "हल हो गई",
};

export const hi = {
  appName: "जनसुनो",
  tagline: "आपकी आवाज़। आपकी शिकायत। आपका शहर।",
  speakNow: "बोलिए",
  listening: "सुन रहा हूँ…",
  tapToSpeak: "माइक दबाकर बोलिए",
  typeInstead: "या यहाँ लिखिए…",
  send: "भेजें",
  noSpeech: "इस ब्राउज़र में आवाज़ पहचान उपलब्ध नहीं है। कृपया Chrome इस्तेमाल करें या लिखकर बताइए।",

  greet: "नमस्ते! मैं जनसुनो हूँ। अपनी समस्या बोलिए, जैसे — मेरे घर के बाहर की लाइट खराब है।",
  understood: (cat: string) => `समझ गया, यह ${cat} की समस्या है।`,
  askCategory: "माफ़ कीजिए, मैं समझ नहीं पाया। समस्या किसकी है — बत्ती, कूड़ा, या सड़क?",
  askLocation: "कृपया नक्शे पर समस्या की जगह चुनिए, या 'मेरी जगह' दबाइए। फिर 'आगे बढ़ें' दबाइए।",
  askPhoto: "क्या आप फ़ोटो जोड़ना चाहेंगे? नहीं तो 'छोड़ें' दबाइए।",
  confirm: (cat: string, ward: string) =>
    `आपकी ${cat} की शिकायत, ${ward} क्षेत्र की। क्या मैं इसे दर्ज कर दूँ? हाँ या नहीं बोलिए।`,
  restart: "ठीक है, फिर से शुरू करते हैं। अपनी समस्या बोलिए।",
  filed: (id: string) => `आपकी शिकायत दर्ज हो गई। आपका शिकायत नंबर है ${spellId(id)}।`,
  merged: (id: string, n: number) =>
    `यह समस्या पहले से दर्ज है। आप इसे बताने वाले ${n}वें व्यक्ति हैं। इसकी प्राथमिकता बढ़ा दी गई है। शिकायत नंबर ${spellId(id)}।`,
  askStatusId: "अपना शिकायत नंबर बोलिए या लिखिए।",
  notFound: "यह शिकायत नंबर नहीं मिला। कृपया दोबारा जाँचिए।",
  askFixed: (cat: string) => `नमस्ते, जनसुनो से। क्या आपकी ${cat} की समस्या ठीक हो गई? हाँ या नहीं बोलिए।`,
  thanksResolved: "बहुत अच्छा! शिकायत को हल के रूप में दर्ज कर दिया गया है। धन्यवाद।",
  escalated: (officer: string) =>
    `माफ़ कीजिए कि समस्या अभी ठीक नहीं हुई। हमने शिकायत ${officer} को आगे बढ़ा दी है और याद दिलाने का संदेश तैयार है।`,
  didNotCatch: "माफ़ कीजिए, कृपया हाँ या नहीं बोलिए।",
  linkedNote: "आप इसे 'मेरी शिकायतें' में कभी भी देख सकते हैं।",
  anonymousNote: "यह गुमनाम शिकायत है — कृपया यह नंबर लिख लीजिए।",

  consentTitle: "आपकी सहमति",
  consentBody:
    "शिकायत दर्ज करने के लिए जनसुनो आपकी आवाज़ (सिर्फ़ टेक्स्ट में बदलकर), जगह और वैकल्पिक फ़ोटो इस्तेमाल करेगा। आपकी आवाज़ की रिकॉर्डिंग सेव नहीं की जाती। यह डेटा केवल शिकायत के लिए है (DPDP अधिनियम 2023 के अनुरूप)।",
  consentAgree: "मैं सहमत हूँ",
  consentDecline: "नहीं",
};

/** Speak an ID like RNC-2026-0042 slowly: "आर एन सी, 2026, 0 0 4 2". */
export function spellId(id: string): string {
  const [prefix, year, seq] = id.split("-");
  if (!seq) return id;
  return `${prefix.split("").join(" ")}, ${year}, ${seq.split("").join(" ")}`;
}

export function isYes(text: string): boolean {
  return /(हाँ|हां|हा\b|जी|ठीक|सही|बिल्कुल|haan|han|ha\b|yes|yeah|ok|okay)/i.test(text) && !isNo(text);
}

export function isNo(text: string): boolean {
  return /(नहीं|नही|नहि|nahi|nahin|nai|\bno\b|not)/i.test(text);
}

export function isSkip(text: string): boolean {
  return /(छोड़|छोड|skip|नहीं|nahi|no)/i.test(text);
}
