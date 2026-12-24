import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { configuredSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  let base = configuredSiteUrl();
  if (!base) {
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
    const proto = h.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
    base = `${proto}://${host}`;
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/app", "/api/"] },
    sitemap: `${base}/sitemap.xml`,
  };
}
