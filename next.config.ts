import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  // 試作なので、検索には出さない。
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default config;
