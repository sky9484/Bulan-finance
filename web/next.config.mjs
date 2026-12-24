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
  headers: async () => [{
    source: "/:path*",
    headers: [
      // These two let the browser use several processor cores to seal an amount: about 10 seconds instead of 25 the first time.
      // The price: anything loaded from another site must allow it, and sign-in windows from other sites can't report back.
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
      // Nobody may show this app inside their own page and trick someone into clicking.
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ],
  }],
  webpack: (config) => {
    // wagmi/walletconnect optional deps that are not used in a MetaMask-only build
    config.externals.push("pino-pretty", "lokijs", "encoding");
    return config;
  },
};
export default nextConfig;
