import { useEffect } from "react";
import { SITE_NAME } from "@/lib/site-config";

export default function SeoHead({
  title,
  description,
  path,
  jsonLd,
}: {
  title: string;
  description: string;
  path: string;
  jsonLd?: Record<string, unknown>;
}) {
  useEffect(() => {
    document.title = title.includes(SITE_NAME) ? title : `${title} — ${SITE_NAME}`;
    const setMeta = (selector: string, attr: string, value: string) => {
      let node = document.head.querySelector(selector);
      if (!node) {
        node = document.createElement("meta");
        if (selector.startsWith("meta[name=")) node.setAttribute("name", selector.slice(11, -2));
        if (selector.startsWith("meta[property=")) node.setAttribute("property", selector.slice(15, -2));
        document.head.appendChild(node);
      }
      node.setAttribute(attr, value);
    };
    setMeta('meta[name="description"]', "content", description);
    setMeta('meta[property="og:title"]', "content", title);
    setMeta('meta[property="og:description"]', "content", description);
    const origin = window.location.origin;
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", `${origin}${path}`);

    const existing = document.getElementById("circuit-sage-jsonld");
    existing?.remove();
    if (jsonLd) {
      const script = document.createElement("script");
      script.id = "circuit-sage-jsonld";
      script.type = "application/ld+json";
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }
  }, [title, description, path, jsonLd]);
  return null;
}
