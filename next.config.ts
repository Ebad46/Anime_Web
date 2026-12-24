import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    SUPA_URL: process.env.SUPA_URL,
    SUPA_ANON: process.env.SUPA_ANON,
  },
};

export default nextConfig;
