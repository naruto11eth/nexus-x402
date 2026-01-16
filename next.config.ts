import type { NextConfig } from "next";
import { ProvidePlugin } from "webpack";

const nextConfig: NextConfig = {
  // Empty turbopack config to allow webpack config
  turbopack: {},
  // Use webpack instead of turbopack for proper polyfill support
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Provide Buffer globally for browser
      config.plugins.push(
        new ProvidePlugin({
          Buffer: ["buffer", "Buffer"],
        })
      );

      // Ensure buffer is resolved
      config.resolve.fallback = {
        ...config.resolve.fallback,
        buffer: require.resolve("buffer/"),
      };
    }
    return config;
  },
};

export default nextConfig;
