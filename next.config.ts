import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // lib/schema.ts reads supabase/migrations/*.sql at runtime to build the
  // schema on an empty project — make sure the files ship with the functions.
  outputFileTracingIncludes: {
    "/**": ["./supabase/migrations/**"],
  },
  // Don't auto-write AGENTS.md / upgrade reminders into the repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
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
