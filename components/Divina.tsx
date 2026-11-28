import { cn } from "@/lib/utils";

export type DivinaMood = "idle" | "thinking" | "happy" | "alert" | "sleepy";

export interface DivinaProps {
  mood?: DivinaMood;
  /** Rendered width/height in px. */
  size?: number;
  /** Optional speech bubble. Rendered as plain text, never as HTML. */
  bubble?: string;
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

/** Divina, the mascot. Pure SVG + CSS (keyframes live in app/globals.css). */
export function Divina({ mood = "idle", size = 120, bubble, className }: DivinaProps) {
  return (
    <div className={cn("inline-flex items-end gap-2", className)} data-mood={mood}>
      <svg
        viewBox="0 0 120 120"
        width={size}
        height={size}
        role="img"
        aria-label={`Divina is ${mood}`}
        className={cn("divina shrink-0 overflow-visible", `divina-${mood}`)}
      >
        <ellipse cx={60} cy={110} rx={30} ry={5} fill="var(--divina-shadow)" className="divina-ground" />
        <g className="divina-body">
          {/* antenna + bow-bulb */}
          <path d="M60 26 q-2 -10 6 -15" {...stroke} />
          <circle cx={67} cy={9} r={5} fill="var(--divina-accent)" stroke="var(--divina-ink)" strokeWidth={3} />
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
          <Eyes mood={mood} />
          <Mouth mood={mood} />
        </g>
        <Extras mood={mood} />
      </svg>
      {bubble && (
        <p
          role="status"
          className="relative mb-[12%] max-w-xs rounded-2xl rounded-bl-sm border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-[var(--divina-shadow-soft)]"
        >
          {bubble}
        </p>
      )}
    </div>
  );
}

export default Divina;
