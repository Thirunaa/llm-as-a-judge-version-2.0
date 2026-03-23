import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@llm-judge/db", "@llm-judge/shared"],
  serverExternalPackages: [
    "@prisma/client",
    "prisma",
    "pdf-parse",
    "mammoth",
    "bcryptjs",
    "@auth/prisma-adapter",
  ],
};

export default nextConfig;
