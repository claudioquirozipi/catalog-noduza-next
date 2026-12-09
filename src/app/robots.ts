import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/share";

// Todo se puede rastrear salvo los resultados de búsqueda del catálogo (?q=), que repetirían
// los mismos productos en miles de URLs. El libro de reclamaciones se excluye con noindex en su página.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/*?q=" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
