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

const nextConfig: NextConfig = {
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
