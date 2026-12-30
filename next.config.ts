import type { NextConfig } from "next";

// next.config.ts is evaluated at BUILD time, so NEXT_PUBLIC_SUPABASE_URL must
// be present in the build environment. Falling back silently to localhost in
// production would make every question image 400 with a confusing error, so
// fail loudly instead.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!supabaseUrl && process.env.NODE_ENV === "production") {
  throw new Error(
    "NEXT_PUBLIC_SUPABASE_URL must be set at build time for question images to load"
  );
}
const supabase = new URL(supabaseUrl ?? "http://127.0.0.1:54321");
const isLocalSupabase = ["127.0.0.1", "localhost", "::1"].includes(
  supabase.hostname
);

const nextConfig: NextConfig = {
  // The how-to guides' screenshots are read from disk at request time (they
  // are kept out of public/), so the deployed function has to carry them.
  outputFileTracingIncludes: {
    "/api/guide/images/*": ["./content/guide/**/*"],
    "/api/admin/guide/images/*": ["./content/admin-guide/**/*"],
  },

  // The learner course section was rebranded to CME and moved from /courses
  // to /cme. Permanent redirects keep old bookmarks, dashboard links shared
  // between learners and anything already indexed working.
  async redirects() {
    return [
      { source: "/courses", destination: "/cme", permanent: true },
      { source: "/courses/:path*", destination: "/cme/:path*", permanent: true },
    ];
  },

  images: {
    // Next 16 refuses to optimize images that resolve to a private IP — an
    // SSRF guard. Local Supabase serves Storage from 127.0.0.1:54321, so the
    // guard has to be lifted for local development only. A hosted project is
    // a public https host and keeps the protection.
    dangerouslyAllowLocalIP: isLocalSupabase,

    // Scoped to exact hosts and path prefixes rather than wildcards, so a
    // stray remote URL elsewhere can't quietly become an optimized image.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/photo-**",
      },
      {
        protocol: supabase.protocol.replace(":", "") as "http" | "https",
        hostname: supabase.hostname,
        port: supabase.port,
        pathname: "/storage/v1/object/public/question-images/**",
      },
      {
        protocol: supabase.protocol.replace(":", "") as "http" | "https",
        hostname: supabase.hostname,
        port: supabase.port,
        pathname: "/storage/v1/object/public/org-branding/**",
      },
      {
        protocol: supabase.protocol.replace(":", "") as "http" | "https",
        hostname: supabase.hostname,
        port: supabase.port,
        pathname: "/storage/v1/object/public/guide-images/**",
      },
      {
        // Figures, diagrams and rendered pages cropped from the study
        // materials, cited by the AI tutor.
        protocol: supabase.protocol.replace(":", "") as "http" | "https",
        hostname: supabase.hostname,
        port: supabase.port,
        pathname: "/storage/v1/object/public/study-images/**",
      },
    ],
  },
};

export default nextConfig;
