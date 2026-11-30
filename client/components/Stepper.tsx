// Picture progress bar for the complaint flow — readable without reading.
const STEPS = [
  { icon: "🗣️", label: "बोलिए" },
  { icon: "📍", label: "जगह" },
  { icon: "📷", label: "फ़ोटो" },
  { icon: "👍", label: "पुष्टि" },
  { icon: "🎫", label: "नंबर" },
];

export type FlowStep = 0 | 1 | 2 | 3 | 4;

export default function Stepper({ current }: { current: FlowStep }) {
  return (
    <ol className="relative flex items-start justify-between" aria-label="शिकायत के चरण">
      <span className="absolute left-[10%] right-[10%] top-5 h-1 rounded-full bg-[var(--line)]" aria-hidden />
      <span
        className="absolute left-[10%] top-5 h-1 rounded-full bg-[var(--brand)] transition-all duration-500"
        style={{ width: `${(current / (STEPS.length - 1)) * 80}%` }}
        aria-hidden
      />
      {STEPS.map((s, i) => {
        const state = i < current ? "done" : i === current ? "now" : "next";
        return (
          <li key={s.label} className="relative z-10 flex w-1/5 flex-col items-center gap-1" aria-current={state === "now" ? "step" : undefined}>
            <span
              className={`grid h-11 w-11 place-items-center rounded-full border-2 text-xl transition
                ${state === "done" ? "border-[var(--leaf)] bg-[var(--leaf)] text-white" : ""}
                ${state === "now" ? "scale-110 border-[var(--brand)] bg-white shadow-md" : ""}
                ${state === "next" ? "border-[var(--line)] bg-white opacity-70" : ""}`}
            >
              {state === "done" ? "✓" : <span aria-hidden>{s.icon}</span>}
            </span>
            <span className={`text-xs font-bold sm:text-sm ${state === "now" ? "text-[var(--brand)]" : "text-[var(--muted)]"}`}>{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
