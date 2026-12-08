import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // The editor is not a page to be found: disallowed here and noindex on the
    // route itself. Neither is security — the session check is.
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/admin"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}