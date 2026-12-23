/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // A second copy can run beside the served one while we work.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Pages that moved. Old links and bookmarks keep working.
  redirects: async () => [
    { source: "/app/save", destination: "/app/lend", permanent: false },
    { source: "/app/borrow", destination: "/app/lend?do=borrow", permanent: false },
    { source: "/app/halal", destination: "/app/stocks?tab=halal", permanent: false },
  ],
  webpack: (config) => {
    // wagmi/walletconnect optional deps that are not used in a MetaMask-only build
    config.externals.push("pino-pretty", "lokijs", "encoding");
    return config;
  },
};
export default nextConfig;
