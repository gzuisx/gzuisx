import type { MetadataRoute } from "next";

// Site de lista fechada: pedimos aos buscadores que não indexem.
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", disallow: "/" }] };
}
