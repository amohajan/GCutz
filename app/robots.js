import { SITE_URL } from "@/lib/siteUrl";
export default function robots() {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/my-bookings", "/login"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
