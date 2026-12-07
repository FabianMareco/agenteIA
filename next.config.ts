import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Mongoose y el SDK de Anthropic se ejecutan solo en el servidor.
  serverExternalPackages: ["mongoose"],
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
