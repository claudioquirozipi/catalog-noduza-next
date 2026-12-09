import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/share";

// Por ahora solo la landing: la API no tiene una lista pública de tiendas. Google encuentra los
// catálogos por los enlaces que las tiendas comparten (Instagram, TikTok, WhatsApp…).
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE_URL, changeFrequency: "weekly", priority: 1 }];
}
