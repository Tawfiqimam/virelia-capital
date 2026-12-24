import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { configuredSiteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let base = configuredSiteUrl();
  if (!base) {
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
    const proto = h.get("x-forwarded-proto") || (host.includes("localhost") ? "http" : "https");
    base = `${proto}://${host}`;
  }
  return ["", "/projects", "/market", "/calculator", "/transparency", "/faq", "/risk", "/terms", "/privacy", "/register", "/login"]
    .map((path) => ({ url: `${base}${path}`, lastModified: new Date() }));
}
