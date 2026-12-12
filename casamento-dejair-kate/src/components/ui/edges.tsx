/** Bordas de papel: rasgada (artesanal) e recortada em ondas (bandeirola). */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function tornPath(seed: number, width = 1440, height = 44) {
  const rand = rng(seed);
  let d = `M0 ${height} L0 ${height * 0.55}`;
  let x = 0;
  while (x < width) {
    x += 6 + rand() * 16;
    const y = height * 0.38 + rand() * height * 0.34 + (rand() > 0.9 ? -height * 0.18 : 0);
    d += ` L${Math.min(x, width).toFixed(1)} ${y.toFixed(1)}`;
  }
  return d + ` L${width} ${height} Z`;
}

/**
 * Faixa de papel rasgado. `color` é a cor da seção que ganha a borda;
 * `side="top"` fica acima dela e `side="bottom"`, abaixo.
 */
export function TornEdge({
  color,
  side = "bottom",
  seed = 11,
  className = "",
}: {
  color: string;
  side?: "top" | "bottom";
  seed?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1440 44"
      preserveAspectRatio="none"
      className={`pointer-events-none block h-[22px] w-full sm:h-[34px] ${side === "bottom" ? "rotate-180" : ""} ${className}`}
    >
      <path d={tornPath(seed)} fill={color} />
    </svg>
  );
}

/** Borda em ondas (papel picotado, como bandeirola de festa). */
export function ScallopEdge({
  color,
  side = "bottom",
  className = "",
  size = 28,
}: {
  color: string;
  side?: "top" | "bottom";
  className?: string;
  size?: number;
}) {
  const id = `scallop-${size}-${side}`;
  return (
    <svg aria-hidden className={`pointer-events-none block w-full ${className}`} height={size / 2} preserveAspectRatio="none">
      <defs>
        <pattern id={id} width={size} height={size / 2} patternUnits="userSpaceOnUse">
          {side === "bottom" ? (
            <path d={`M0 0 H${size} V0 A${size / 2} ${size / 2} 0 0 1 0 0Z`} fill={color} />
          ) : (
            <path d={`M0 ${size / 2} A${size / 2} ${size / 2} 0 0 1 ${size} ${size / 2}Z`} fill={color} />
          )}
        </pattern>
      </defs>
      <rect width="100%" height={size / 2} fill={`url(#${id})`} />
    </svg>
  );
}
