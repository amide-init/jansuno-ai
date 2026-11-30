import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Docker: standalone server. Firebase Hosting: static export (npm run build:static).
  output: process.env.NEXT_OUTPUT === "export" ? "export" : "standalone",
  poweredByHeader: false,
};

export default nextConfig;
