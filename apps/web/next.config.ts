import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Run Tailwind v4 over our CSS (globals.css imports "tailwindcss").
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
