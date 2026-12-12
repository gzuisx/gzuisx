/**
 * Ilustrações botânicas em estilo "papel recortado", desenhadas em SVG puro.
 * Formas geradas de maneira determinística (sem imagens externas), leves e
 * nítidas em qualquer tela.
 */
import { useId, type CSSProperties, type SVGProps } from "react";

type Base = Omit<SVGProps<SVGSVGElement>, "children"> & { title?: string };

function a11y(title?: string) {
  return title ? { role: "img" as const, "aria-label": title } : { "aria-hidden": true as const };
}

/** Gerador pseudo-aleatório determinístico (mesmo desenho em servidor e cliente). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/* -------------------------------------------------------------------------- */
/*  Hibisco                                                                    */
/* -------------------------------------------------------------------------- */

const PETAL =
  "M0 0 C-24 -10 -60 -36 -58 -70 C-57 -86 -46 -95 -33 -90 C-26 -100 -10 -103 -1 -94 C8 -103 26 -101 32 -90 C47 -95 59 -82 56 -66 C58 -34 24 -9 0 0Z";

export function Hibiscus({
  petal = "var(--color-hibisco)",
  shade = "var(--color-hibisco-deep)",
  eye = "#7d0f35",
  pollen = "var(--color-manga)",
  title,
  ...props
}: Base & { petal?: string; shade?: string; eye?: string; pollen?: string }) {
  return (
    <svg viewBox="-108 -122 216 226" {...a11y(title)} {...props}>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} transform={`rotate(${i * 72 + 8})`}>
          <path d={PETAL} fill={petal} stroke={shade} strokeWidth="1.3" strokeOpacity=".55" strokeLinejoin="round" />
          {/* parte da pétala que fica sob a vizinha */}
          <path d="M0 0 C-24 -10 -60 -36 -58 -70 C-57 -86 -46 -95 -33 -90 C-40 -70 -30 -30 0 0Z" fill={shade} opacity=".42" />
          <path
            d="M0 -6 C-6 -30 -14 -56 -24 -82 M0 -6 C1 -34 1 -62 -1 -90 M0 -6 C8 -32 18 -56 30 -80"
            stroke={shade}
            strokeWidth="1.3"
            fill="none"
            opacity=".5"
            strokeLinecap="round"
          />
        </g>
      ))}
      {/* olho escuro com raios */}
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} transform={`rotate(${i * 72 + 44})`} d="M-9 0 C-8 -16 -4 -30 0 -40 C4 -30 8 -16 9 0Z" fill={eye} opacity=".75" />
      ))}
      <circle r="17" fill={eye} />
      {/* coluna do estame, longa como no hibisco de verdade */}
      <g transform="rotate(-34)">
        <path d="M0 0 C4 -36 3 -72 -1 -104" stroke={pollen} strokeWidth="4.2" fill="none" strokeLinecap="round" />
        {[
          [-1, -104],
          [7, -98],
          [-8, -96],
          [5, -88],
          [-6, -86],
          [10, -108],
          [-4, -112],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="4.4" fill={pollen} />
        ))}
        <circle cx="-1" cy="-106" r="3" fill={eye} />
      </g>
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Plumeria (jasmim-manga)                                                    */
/* -------------------------------------------------------------------------- */

export function Plumeria({
  petal = "#fffaf0",
  heart = "var(--color-manga)",
  edge = "#e9c79a",
  title,
  ...props
}: Base & { petal?: string; heart?: string; edge?: string }) {
  const gid = useId();
  return (
    <svg viewBox="-62 -62 124 124" {...a11y(title)} {...props}>
      <defs>
        <radialGradient id={gid} r="0.5">
          <stop offset="0" stopColor={heart} />
          <stop offset=".55" stopColor={heart} stopOpacity=".85" />
          <stop offset="1" stopColor={heart} stopOpacity="0" />
        </radialGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((i) => (
        <path
          key={i}
          transform={`rotate(${i * 72})`}
          d="M0 0 C-16 -12 -14 -46 10 -54 C32 -60 48 -42 40 -26 C32 -10 16 -2 0 0Z"
          fill={petal}
          stroke={edge}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      ))}
      <circle r="24" fill={`url(#${gid})`} />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Costela-de-adão (Monstera)                                                 */
/* -------------------------------------------------------------------------- */

export function Monstera({
  fill = "var(--color-folha)",
  vein = "var(--color-folha-2)",
  title,
  ...props
}: Base & { fill?: string; vein?: string }) {
  const id = useId();
  // Recortes em cunha (largos na borda, finos perto da nervura) + furinhos
  const wedges: string[] = [];
  const holes: { cx: number; cy: number; rot: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const y = -66 + i * 33;
    for (const s of [-1, 1]) {
      wedges.push(
        `M${s * 16} ${y + 12} L${s * 130} ${y - 44} L${s * 130} ${y - 26} Z`,
      );
      if (i < 4) holes.push({ cx: s * 34, cy: y + 22, rot: s * -32 });
    }
  }
  return (
    <svg viewBox="-112 -112 224 244" {...a11y(title)} {...props}>
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x="-120" y="-120" width="240" height="260">
          <path
            d="M0 70 C-8 88 -30 98 -58 88 C-94 74 -108 30 -102 -14 C-96 -64 -54 -104 -4 -104 L0 -96 L4 -104 C54 -104 96 -64 102 -14 C108 30 94 74 58 88 C30 98 8 88 0 70Z"
            fill="#fff"
          />
          {wedges.map((d, i) => (
            <path key={i} d={d} fill="#000" />
          ))}
          {holes.map((h, i) => (
            <ellipse key={i} cx={h.cx} cy={h.cy} rx="3.6" ry="8" transform={`rotate(${h.rot} ${h.cx} ${h.cy})`} fill="#000" />
          ))}
        </mask>
      </defs>
      <g mask={`url(#${id})`}>
        <rect x="-120" y="-120" width="240" height="260" fill={fill} />
        <path d="M0 74 C1 20 1 -40 0 -98" stroke={vein} strokeWidth="3.5" fill="none" />
        {Array.from({ length: 5 }, (_, i) => -66 + i * 33).map((y) => (
          <path
            key={y}
            d={`M-2 ${y + 4} Q-40 ${y - 6} -96 ${y - 28} M2 ${y + 4} Q40 ${y - 6} 96 ${y - 28}`}
            stroke={vein}
            strokeWidth="1.6"
            fill="none"
            opacity=".7"
          />
        ))}
      </g>
      <path d="M0 72 C1 90 3 108 -1 128" stroke={fill} strokeWidth="5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Folha de palmeira                                                          */
/* -------------------------------------------------------------------------- */

export function PalmFrond({
  fill = "var(--color-folha-2)",
  rib = "var(--color-folha)",
  seed = 7,
  leaflets = 22,
  title,
  ...props
}: Base & { fill?: string; rib?: string; seed?: number; leaflets?: number }) {
  const rand = rng(seed);
  // Nervura central: curva quadrática de (0,0) até (300,-40)
  const P0 = [0, 0];
  const P1 = [150, -110];
  const P2 = [310, -30];
  const at = (t: number) => {
    const x = (1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0];
    const y = (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1];
    const dx = 2 * (1 - t) * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]);
    const dy = 2 * (1 - t) * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1]);
    return { x, y, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
  };
  const blades: string[] = [];
  for (let i = 0; i < leaflets; i++) {
    const t = 0.08 + (i / leaflets) * 0.9;
    const p = at(t);
    const len = (1 - t * 0.72) * (88 + rand() * 22);
    const w = 7 + (1 - t) * 6;
    for (const side of [-1, 1]) {
      const spread = side * (52 - t * 22 + rand() * 10);
      blades.push(
        `<path transform="translate(${r2(p.x)} ${r2(p.y)}) rotate(${r2(p.angle + spread)})" d="M0 0 C${r2(len * 0.3)} ${r2(-w)} ${r2(len * 0.75)} ${r2(-w * 0.6)} ${r2(len)} ${r2(side * 3)} C${r2(len * 0.7)} ${r2(w * 0.5)} ${r2(len * 0.3)} ${r2(w * 0.6)} 0 0Z"/>`,
      );
    }
  }
  return (
    <svg viewBox="-20 -170 360 260" {...a11y(title)} {...props}>
      <g fill={fill} dangerouslySetInnerHTML={{ __html: blades.join("") }} />
      <path d="M0 0 Q150 -110 310 -30" stroke={rib} strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M0 0 Q-10 30 -18 80" stroke={rib} strokeWidth="5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Raminho delicado (folhas alternadas)                                       */
/* -------------------------------------------------------------------------- */

export function Sprig({
  fill = "var(--color-musgo)",
  seed = 3,
  leaves = 9,
  title,
  ...props
}: Base & { fill?: string; seed?: number; leaves?: number }) {
  const rand = rng(seed);
  const items: { x: number; y: number; rot: number; s: number }[] = [];
  for (let i = 0; i < leaves; i++) {
    const t = i / leaves;
    const y = -t * 190;
    const x = Math.sin(t * 3.2) * 14;
    const side = i % 2 === 0 ? -1 : 1;
    items.push({ x, y, rot: side * (48 + rand() * 18), s: 1 - t * 0.45 });
  }
  return (
    <svg viewBox="-70 -215 140 230" {...a11y(title)} {...props}>
      <path d="M0 10 C14 -50 -12 -120 8 -200" stroke={fill} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {items.map((l, i) => (
        <path
          key={i}
          transform={`translate(${r2(l.x)} ${r2(l.y)}) rotate(${r2(l.rot)}) scale(${r2(l.s)})`}
          d="M0 0 C8 -10 10 -30 0 -44 C-10 -30 -8 -10 0 0Z"
          fill={fill}
        />
      ))}
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Sol / estrela recortada                                                    */
/* -------------------------------------------------------------------------- */

export function Sunburst({
  fill = "var(--color-manga)",
  rays = 16,
  title,
  ...props
}: Base & { fill?: string; rays?: number }) {
  const pts: string[] = [];
  for (let i = 0; i < rays * 2; i++) {
    const a = (i / (rays * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 50 : 30;
    pts.push(`${r2(Math.cos(a) * r)},${r2(Math.sin(a) * r)}`);
  }
  return (
    <svg viewBox="-52 -52 104 104" {...a11y(title)} {...props}>
      <polygon points={pts.join(" ")} fill={fill} />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Composição: buquê tropical recortado                                       */
/* -------------------------------------------------------------------------- */

type ClusterProps = {
  className?: string;
  style?: CSSProperties;
  /** "corner" para cantos de foto, "spray" para arranjos horizontais */
  variant?: "corner" | "spray" | "small";
};

export function TropicalCluster({ className, style, variant = "corner" }: ClusterProps) {
  if (variant === "small") {
    return (
      <div className={`relative ${className ?? ""}`} style={style} aria-hidden>
        <Monstera className="sway-slow absolute left-[6%] top-[4%] w-[58%] -rotate-[28deg]" style={{ "--origin": "50% 100%" } as CSSProperties} />
        <Hibiscus className="absolute right-[2%] bottom-[8%] w-[54%]" />
        <Plumeria className="absolute left-[18%] bottom-[0%] w-[30%] rotate-12" />
      </div>
    );
  }
  if (variant === "spray") {
    return (
      <div className={`relative ${className ?? ""}`} style={style} aria-hidden>
        <PalmFrond className="sway-slow absolute left-0 top-[8%] w-[62%] -rotate-6" style={{ "--origin": "0% 70%" } as CSSProperties} />
        <PalmFrond seed={21} fill="var(--color-musgo)" className="sway absolute right-0 top-[2%] w-[55%] -scale-x-100 rotate-3" style={{ "--origin": "100% 70%" } as CSSProperties} />
        <Monstera className="absolute left-[34%] top-[16%] w-[26%] -rotate-12" />
        <Hibiscus className="absolute left-[43%] top-[34%] w-[22%]" />
        <Hibiscus petal="var(--color-papaia)" shade="var(--color-papaia-deep)" eye="#8a2a0a" className="absolute left-[28%] top-[44%] w-[15%] rotate-45" />
        <Plumeria className="absolute left-[58%] top-[52%] w-[11%]" />
        <Sunburst className="absolute left-[62%] top-[24%] w-[6%]" />
      </div>
    );
  }
  return (
    <div className={`relative ${className ?? ""}`} style={style} aria-hidden>
      <PalmFrond
        className="sway-slow absolute -left-[6%] top-[0%] w-[92%] -rotate-[22deg]"
        style={{ "--origin": "0% 80%" } as CSSProperties}
      />
      <Monstera
        className="sway absolute left-[30%] top-[6%] w-[46%] rotate-[24deg]"
        style={{ "--origin": "50% 100%" } as CSSProperties}
      />
      <Sprig className="absolute left-[4%] top-[20%] w-[24%] -rotate-[40deg]" />
      <Hibiscus className="absolute left-[18%] top-[34%] w-[46%]" />
      <Hibiscus
        petal="var(--color-papaia)"
        shade="var(--color-papaia-deep)"
        eye="#8a2a0a"
        className="absolute left-[52%] top-[44%] w-[32%] rotate-[50deg]"
      />
      <Plumeria className="absolute left-[8%] top-[60%] w-[20%] -rotate-12" />
      <Plumeria className="absolute left-[50%] top-[24%] w-[15%] rotate-[30deg]" />
      <Sunburst className="absolute left-[70%] top-[30%] w-[9%]" />
    </div>
  );
}
