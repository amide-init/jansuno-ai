// Hand-drawn inline SVG illustrations, inspired by Jharkhand's Sohrai / Khovar
// folk wall art: earthy colours, simple figures, dotted borders. Picture-first
// so citizens who can't read much can still use every screen.
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { title?: string };

const EARTH = "var(--ill-earth)";
const OCHRE = "var(--ill-ochre)";
const CREAM = "var(--ill-cream)";
const INK = "var(--ill-ink)";
const LEAF = "var(--ill-leaf)";
const SKY = "var(--ill-sky)";

function Svg({ title, children, ...rest }: P & { children: React.ReactNode }) {
  return (
    <svg role={title ? "img" : undefined} aria-hidden={title ? undefined : true} {...rest}>
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

/** Stick-figure villager in Warli/Sohrai style (two triangles + circle head). */
function Villager({ x, y, s = 1, color = INK, speaking = false }: { x: number; y: number; s?: number; color?: string; speaking?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke={color} strokeWidth={2.5} strokeLinecap="round" fill={color}>
      <circle cx="0" cy="-34" r="7" stroke="none" />
      <path d="M-10 -24 L10 -24 L0 -12 Z" stroke="none" />
      <path d="M0 -12 L-10 2 L10 2 Z" stroke="none" />
      <path d="M-10 -22 L-18 -10 M10 -22 L18 -30" fill="none" />
      <path d="M-5 2 L-9 18 M5 2 L9 18" fill="none" />
      {speaking && (
        <g fill="none" stroke={OCHRE} strokeWidth={2.5}>
          <path d="M18 -42 q6 6 0 12" />
          <path d="M24 -46 q10 10 0 20" />
          <path d="M30 -50 q14 14 0 28" />
        </g>
      )}
    </g>
  );
}

function Hut({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-34" y="-30" width="68" height="40" fill={CREAM} stroke={INK} strokeWidth="2.5" />
      <path d="M-44 -28 L0 -62 L44 -28 Z" fill={EARTH} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M-30 -36 L30 -36 M-20 -46 L20 -46" stroke={OCHRE} strokeWidth="2" strokeDasharray="4 4" />
      <rect x="-9" y="-12" width="18" height="22" fill={INK} rx="2" />
      <path d="M-30 -4 h12 M18 -4 h12" stroke={EARTH} strokeWidth="3" strokeDasharray="2 3" />
    </g>
  );
}

function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-3" y="-30" width="6" height="30" fill={INK} />
      <circle cx="0" cy="-44" r="22" fill={LEAF} />
      <g fill={CREAM}>
        <circle cx="-8" cy="-48" r="2" /><circle cx="6" cy="-52" r="2" /><circle cx="2" cy="-38" r="2" /><circle cx="-12" cy="-36" r="2" /><circle cx="12" cy="-42" r="2" />
      </g>
    </g>
  );
}

function StreetLamp({ x, y, s = 1, on = true }: { x: number; y: number; s?: number; on?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {on && <circle cx="14" cy="-76" r="16" fill={OCHRE} opacity="0.35" />}
      <path d="M0 0 V-80 q0 -6 8 -6 h8" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M8 -80 h14 l-3 7 h-8 Z" fill={INK} />
      <circle cx="15" cy="-71" r="4" fill={on ? OCHRE : "#9ca3af"} />
    </g>
  );
}

/** Dotted Sohrai-style border band. */
function Border({ y, w }: { y: number; w: number }) {
  return (
    <g>
      <path d={`M0 ${y} H${w}`} stroke={INK} strokeWidth="2" />
      <path d={`M0 ${y + 8} H${w}`} stroke={OCHRE} strokeWidth="4" strokeDasharray="2 8" strokeLinecap="round" />
    </g>
  );
}

export function VillageHero(props: P) {
  return (
    <Svg viewBox="0 0 400 220" {...props}>
      <rect width="400" height="220" fill={SKY} />
      <circle cx="330" cy="52" r="26" fill={OCHRE} />
      <g stroke={OCHRE} strokeWidth="3" strokeLinecap="round">
        {Array.from({ length: 10 }).map((_, i) => {
          const a = (i / 10) * Math.PI * 2;
          return <line key={i} x1={330 + Math.cos(a) * 32} y1={52 + Math.sin(a) * 32} x2={330 + Math.cos(a) * 40} y2={52 + Math.sin(a) * 40} />;
        })}
      </g>
      <path d="M0 150 Q100 120 200 145 T400 140 V220 H0 Z" fill={EARTH} opacity="0.9" />
      <Hut x={80} y={160} />
      <Hut x={170} y={168} s={0.8} />
      <Tree x={250} y={170} s={1.1} />
      <StreetLamp x={300} y={185} s={0.9} on={false} />
      <Villager x={350} y={190} s={1.2} color={CREAM} speaking />
      <Villager x={40} y={196} s={0.9} color={INK} />
      <Border y={200} w={400} />
    </Svg>
  );
}

export function StreetlightArt(props: P) {
  return (
    <Svg viewBox="0 0 120 120" {...props}>
      <rect width="120" height="120" rx="20" fill={SKY} />
      <path d="M0 98 H120 V120 H0 Z" fill={EARTH} />
      <StreetLamp x={48} y={100} s={1} on={false} />
      <g stroke={INK} strokeWidth="3" strokeLinecap="round"><path d="M80 24 l10 10 M90 24 l-10 10" /></g>
      <Villager x={90} y={98} s={0.8} color={INK} />
    </Svg>
  );
}

export function GarbageArt(props: P) {
  return (
    <Svg viewBox="0 0 120 120" {...props}>
      <rect width="120" height="120" rx="20" fill={SKY} />
      <path d="M0 98 H120 V120 H0 Z" fill={EARTH} />
      <path d="M22 98 Q40 58 60 74 Q76 56 98 98 Z" fill={LEAF} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <g fill={CREAM} stroke={INK} strokeWidth="2">
        <rect x="38" y="80" width="12" height="9" transform="rotate(-15 44 84)" />
        <circle cx="66" cy="84" r="6" />
        <path d="M78 90 l8 -10 l6 10 Z" />
      </g>
      <g fill={INK}>
        <circle cx="46" cy="50" r="2.5" /><circle cx="62" cy="42" r="2.5" /><circle cx="76" cy="52" r="2.5" />
      </g>
      <g stroke={INK} strokeWidth="1.5" fill="none"><path d="M42 48 q4 -4 8 0" /><path d="M58 40 q4 -4 8 0" /><path d="M72 50 q4 -4 8 0" /></g>
    </Svg>
  );
}

export function PotholeArt(props: P) {
  return (
    <Svg viewBox="0 0 120 120" {...props}>
      <rect width="120" height="120" rx="20" fill={SKY} />
      <path d="M0 70 L120 70 L120 120 L0 120 Z" fill="#6b5b4e" />
      <path d="M0 92 H40 M56 92 H120" stroke={CREAM} strokeWidth="4" strokeDasharray="12 10" />
      <ellipse cx="60" cy="94" rx="24" ry="10" fill={INK} />
      <path d="M38 92 l-8 -6 M82 92 l9 -5 M60 84 l2 -8" stroke={INK} strokeWidth="2.5" />
      <g transform="translate(86 66)">
        <path d="M-10 0 h20 l-4 -24 h-12 Z" fill={OCHRE} stroke={INK} strokeWidth="2" />
        <path d="M-8 -8 h16 M-7 -16 h14" stroke={CREAM} strokeWidth="3" />
      </g>
    </Svg>
  );
}

export function MapPinArt(props: P) {
  return (
    <Svg viewBox="0 0 120 120" {...props}>
      <rect width="120" height="120" rx="20" fill={SKY} />
      <path d="M10 90 L40 74 L70 88 L110 70 V110 H10 Z" fill={LEAF} opacity="0.6" />
      <path d="M60 22 c-16 0 -26 12 -26 26 c0 20 26 44 26 44 s26 -24 26 -44 c0 -14 -10 -26 -26 -26 Z" fill={EARTH} stroke={INK} strokeWidth="3" />
      <circle cx="60" cy="48" r="9" fill={CREAM} />
    </Svg>
  );
}

export function CameraArt(props: P) {
  return (
    <Svg viewBox="0 0 120 120" {...props}>
      <rect width="120" height="120" rx="20" fill={SKY} />
      <rect x="22" y="40" width="76" height="52" rx="10" fill={EARTH} stroke={INK} strokeWidth="3" />
      <path d="M44 40 l6 -10 h20 l6 10" fill={EARTH} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="60" cy="66" r="16" fill={CREAM} stroke={INK} strokeWidth="3" />
      <circle cx="60" cy="66" r="7" fill={INK} />
    </Svg>
  );
}

export function ThumbsArt({ yes, ...props }: P & { yes: boolean }) {
  return (
    <Svg viewBox="0 0 120 120" {...props}>
      <rect width="120" height="120" rx="60" fill={yes ? LEAF : EARTH} />
      {yes ? (
        <path d="M34 62 l18 18 l36 -38" stroke={CREAM} strokeWidth="12" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M40 40 l40 40 M80 40 l-40 40" stroke={CREAM} strokeWidth="12" strokeLinecap="round" />
      )}
    </Svg>
  );
}

export function CelebrateArt(props: P) {
  return (
    <Svg viewBox="0 0 200 120" {...props}>
      <rect width="200" height="120" rx="20" fill={SKY} />
      <path d="M0 96 H200 V120 H0 Z" fill={EARTH} />
      <Villager x={70} y={96} s={1.1} color={INK} />
      <Villager x={130} y={96} s={1.1} color={INK} />
      <g fill={OCHRE}>
        {[[30, 30], [60, 18], [100, 26], [140, 16], [170, 32], [50, 50], [150, 50]].map(([x, y], i) => (
          <path key={i} d={`M${x} ${y - 6} l2 4 l4 2 l-4 2 l-2 4 l-2 -4 l-4 -2 l4 -2 Z`} />
        ))}
      </g>
    </Svg>
  );
}

export const CATEGORY_ART = {
  streetlight: StreetlightArt,
  garbage: GarbageArt,
  road_damage: PotholeArt,
} as const;
