import type { MetadataRoute } from "next";

/** Keeps personal and administration pages out of search engines. Access itself is enforced on the server. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/admin", "/auth", "/evidence", "/api", "/login", "/register"] } };
}
