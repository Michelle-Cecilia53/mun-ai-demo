import type { NextConfig } from "next";
const staticDemo = process.env.NEXT_PUBLIC_STATIC_DEMO === "1";
const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  distDir: process.env.MUN_NEXT_DIST_DIR ?? ".next",
  ...(staticDemo
    ? {
        output: "export",
        basePath: process.env.NEXT_PUBLIC_DEMO_BASE ?? "",
        trailingSlash: true,
      }
    : {
        async rewrites() {
          return [
            {
              source: "/api/v1/:path*",
              destination: `${process.env.BACKEND_URL ?? "http://127.0.0.1:8000"}/api/v1/:path*`,
            },
          ];
        },
      }),
};
export default config;
