import type { NextConfig } from "next";

/**
 * Supabase Storage host used by next/image for public listing photos.
 * Derived from NEXT_PUBLIC_SUPABASE_URL so nothing is hard-coded.
 */
function supabaseImagePatterns(): NonNullable<NextConfig["images"]>["remotePatterns"] {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return [];
  try {
    const url = new URL(raw);
    return [
      {
        protocol: url.protocol.replace(":", "") as "http" | "https",
        hostname: url.hostname,
        port: url.port || undefined,
        pathname: "/storage/v1/object/public/**",
      },
    ];
  } catch {
    return [];
  }
}

/**
 * Sent with every response. Scripts and styles are left to Next.js (a strict
 * script policy would need a nonce on every page); these stop framing, content
 * sniffing, plug-ins, foreign form targets and leaking private addresses.
 */
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  // Cache Components is intentionally disabled: almost every page in this app is
  // personalised (it depends on the signed-in Supabase user), so the classic
  // request-time rendering model is simpler and safer here.
  images: {
    remotePatterns: supabaseImagePatterns(),
    // Allow the local Supabase stack (127.0.0.1) to serve images in development.
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production",
  },
  experimental: {
    serverActions: {
      // Photo uploads go straight from the browser to Supabase Storage, so
      // Server Action payloads stay small.
      bodySizeLimit: "2mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
