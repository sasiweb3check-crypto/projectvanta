import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lightweight production build. No extra image domains until we need them.
  poweredByHeader: false,
};

export default nextConfig;
