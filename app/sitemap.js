import { SITE_URL } from "@/lib/siteUrl";
export default function sitemap() {
  return ["", "/book", "/contact"].map((p) => ({ url: SITE_URL + p, lastModified: new Date() }));
}
