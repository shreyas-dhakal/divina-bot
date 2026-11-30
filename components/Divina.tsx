"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type DivinaMood = "idle" | "thinking" | "happy" | "alert" | "sleepy";

export interface DivinaProps {
  mood?: DivinaMood;
  /** Rendered width/height in px. */
  size?: number;
  /** Optional speech bubble. Rendered as plain text, never as HTML. */
  bubble?: string;
  /** Optional element (usually a Button) shown inside the speech bubble, under the text. */
  action?: ReactNode;
  /** Put the speech bubble under the mascot (for narrow spots like a sidebar) instead of beside her. */
  stacked?: boolean;
  /** Eyes follow the cursor, random fidgets, hop on click. Defaults to on for size >= 56. */
  lively?: boolean;
  className?: string;
}

const stroke = { stroke: "var(--divina-ink)", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;

function Eyes({ mood }: { mood: DivinaMood }) {
  switch (mood) {
    case "happy":
      return (
        <g {...stroke} strokeWidth={4}>
          <path d="M38 62 q8 -12 16 0" />
          <path d="M66 62 q8 -12 16 0" />
        </g>
      );
    case "sleepy":
      return (
        <g {...stroke} strokeWidth={4}>
          <path d="M38 62 q8 7 16 0" />
          <path d="M66 62 q8 7 16 0" />
        </g>
      );
    case "alert":
      return (
        <g className="divina-eyes">
          {[46, 74].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy={61} rx={8.5} ry={10.5} fill="var(--divina-eye-white)" stroke="var(--divina-ink)" strokeWidth={2.5} />
              <circle cx={x} cy={61} r={4} fill="var(--divina-ink)" />
            </g>
          ))}
        </g>
      );
    default: {
      // idle / thinking: glossy dark eyes; thinking glances up and right
      const dx = mood === "thinking" ? 2.5 : 0;
      const dy = mood === "thinking" ? -2.5 : 0;
      return (
        <g className="divina-eyes">
          {[46, 74].map((x) => (
            <g key={x} transform={`translate(${dx} ${dy})`}>
              <ellipse cx={x} cy={62} rx={6.5} ry={8} fill="var(--divina-ink)" />
              <circle cx={x + 2} cy={59} r={2.4} fill="var(--divina-eye-white)" />
              <circle cx={x - 2} cy={65} r={1.1} fill="var(--divina-eye-white)" />
            </g>
          ))}
        </g>
      );
    }
  }
}

function Mouth({ mood }: { mood: DivinaMood }) {
  switch (mood) {
    case "happy":
      return <path d="M52 76 q8 10 16 0 z" fill="var(--divina-blush)" stroke="var(--divina-ink)" strokeWidth={3} strokeLinejoin="round" />;
    case "alert":
      return <ellipse cx={60} cy={79} rx={3.5} ry={4.5} fill="var(--divina-ink)" />;
    case "thinking":
      return <path d="M54 79 h10" {...stroke} />;
    case "sleepy":
      return <ellipse cx={60} cy={78} rx={3} ry={2.5} {...stroke} strokeWidth={2.5} />;
    default:
      return <path d="M54 76 q6 6 12 0" {...stroke} />;
  }
}

function Extras({ mood }: { mood: DivinaMood }) {
  if (mood === "thinking")
    return (
      <g fill="var(--divina-accent)" className="divina-dots">
        <circle cx={92} cy={22} r={3.5} />
        <circle cx={101} cy={16} r={3.5} />
        <circle cx={110} cy={10} r={3.5} />
      </g>
    );
  if (mood === "alert")
    return (
      <g className="divina-alert-mark" fill="var(--divina-accent)">
        <rect x={98} y={8} width={7} height={17} rx={3.5} />
        <circle cx={101.5} cy={32} r={3.8} />
      </g>
    );
  if (mood === "sleepy")
    return (
      <g className="divina-zzz" fill="none" stroke="var(--divina-accent)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        <path d="M92 28 h9 l-9 10 h9" />
        <path d="M105 12 h6 l-6 7 h6" strokeWidth={2.5} />
      </g>
    );
  return null;
}


/** Cursor-following eyes, random idle fidgets, and a click hop. All CSS-driven; disabled by prefers-reduced-motion. */
function useLively(enabled: boolean, fidgetOk: boolean) {
  const ref = useRef<SVGSVGElement>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });
  const [fidget, setFidget] = useState<"" | "hop" | "tilt">("");
  const [pop, setPop] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = ref.current?.getBoundingClientRect();
        if (!r) return;
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 300);
        setLook({ x: (dx / d) * 4 * k, y: (dy / d) * 3 * k });
      });
    };
    window.addEventListener("pointermove", onMove);
    return () => { window.removeEventListener("pointermove", onMove); cancelAnimationFrame(raf); };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !fidgetOk) return;
    let t: ReturnType<typeof setTimeout>;
    const schedule = () => {
      t = setTimeout(() => {
        setFidget(Math.random() < 0.5 ? "hop" : "tilt");
        t = setTimeout(() => { setFidget(""); schedule(); }, 900);
      }, 5000 + Math.random() * 7000);
    };
    schedule();
    return () => clearTimeout(t);
  }, [enabled, fidgetOk]);

  useEffect(() => {
    if (!pop) return;
    const t = setTimeout(() => setPop(false), 900);
    return () => clearTimeout(t);
  }, [pop]);

  return { ref, look, fidget, pop, poke: () => setPop(true) };
}

function Sparkles() {
  return (
    <g className="divina-sparkles" fill="var(--divina-accent)">
      {[[18, 22], [104, 30], [96, 96], [24, 92]].map(([x, y], i) => (
        <path key={i} className="divina-sparkle" style={{ animationDelay: `${i * 0.08}s` }} d={`M${x} ${y - 7} q1.5 5.5 7 7 q-5.5 1.5 -7 7 q-1.5 -5.5 -7 -7 q5.5 -1.5 7 -7z`} />
      ))}
    </g>
  );
}

/** Divina, the mascot. Pure SVG + CSS (keyframes live in app/globals.css). */
export function Divina({ mood = "idle", size = 120, bubble, action, stacked, lively, className }: DivinaProps) {
  const on = lively ?? size >= 56;
  const { ref, look, fidget, pop, poke } = useLively(on, mood === "idle" || mood === "happy");
  const tracks = on && (mood === "idle" || mood === "alert" || mood === "thinking");
  return (
    <div className={cn(stacked ? "flex flex-col items-center gap-3" : "inline-flex items-end gap-2", className)} data-mood={mood}>
      <svg
        ref={ref}
        viewBox="0 0 120 120"
        width={size}
        height={size}
        role="img"
        aria-label={`Divina is ${mood}`}
        onClick={on ? poke : undefined}
        className={cn("divina shrink-0 overflow-visible", `divina-${mood}`, on && "divina-lively cursor-pointer", fidget && `divina-fidget-${fidget}`, pop && "divina-clicked")}
      >
        <ellipse cx={60} cy={110} rx={30} ry={5} fill="var(--divina-shadow)" className="divina-ground" />
        <g className="divina-body">
          {/* antenna + bow-bulb */}
          <path d="M60 26 q-2 -10 6 -15" {...stroke} />
          <circle cx={67} cy={9} r={5} fill="var(--divina-accent)" stroke="var(--divina-ink)" strokeWidth={3} className="divina-bulb" />
          {/* ears */}
          <circle cx={22} cy={64} r={7} fill="var(--divina-body-shade)" stroke="var(--divina-ink)" strokeWidth={3} />
          <circle cx={98} cy={64} r={7} fill="var(--divina-body-shade)" stroke="var(--divina-ink)" strokeWidth={3} />
          {/* soft round blob */}
          <path
            d="M60 24 C92 24 104 46 104 70 C104 94 86 106 60 106 C34 106 16 94 16 70 C16 46 28 24 60 24 Z"
            fill="var(--divina-body)"
            stroke="var(--divina-ink)"
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <path d="M30 44 q6 -9 16 -12" {...stroke} stroke="var(--divina-eye-white)" strokeWidth={4} opacity={0.8} />
          <ellipse cx={33} cy={75} rx={7} ry={4.5} fill="var(--divina-blush)" opacity={0.8} />
          <ellipse cx={87} cy={75} rx={7} ry={4.5} fill="var(--divina-blush)" opacity={0.8} />
          <g className="divina-look" style={tracks ? { transform: `translate(${look.x}px, ${look.y}px)` } : undefined}>
            <Eyes mood={mood} />
          </g>
          <Mouth mood={mood} />
        </g>
        <Extras mood={mood} />
        {pop && <Sparkles />}
      </svg>
      {(bubble || action) && (
        <div
          role="status"
          className={cn(
            "relative flex max-w-sm flex-col items-start gap-3 rounded-2xl border bg-popover px-4 py-3 text-sm leading-relaxed text-popover-foreground shadow-[var(--divina-shadow-soft)]",
            stacked ? "w-full" : "mb-[12%] rounded-bl-sm",
          )}
        >
          {stacked && <span aria-hidden className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 border-t border-l bg-popover" />}
          {bubble && <p>{bubble}</p>}
          {action}
        </div>
      )}
    </div>
  );
}

export default Divina;
