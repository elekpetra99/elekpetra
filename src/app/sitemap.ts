import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Real content change time: newest mtime among content/*.json, not the build
// clock — a rebuild with no content change must not claim "modified now".
function newestContentMtime(): Date {
  try {
    const dir = path.join(process.cwd(), "content");
    const times = readdirSync(dir)
      .filter((name) => name.endsWith(".json"))
      .map((name) => statSync(path.join(dir, name)).mtimeMs);
    if (times.length === 0) return new Date();
    return new Date(Math.max(...times));
  } catch {
    return new Date();
  }
}

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      lastModified: newestContentMtime(),
      changeFrequency: "monthly",
      priority: 1,
    },
  ];
}
