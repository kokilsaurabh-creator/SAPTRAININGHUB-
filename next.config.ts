import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  serverExternalPackages: ["exceljs"],
  outputFileTracingIncludes: { "/**": ["./content/guide/**/*"] },
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
};
export default nextConfig;
