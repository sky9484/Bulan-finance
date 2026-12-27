/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // A second copy can run beside the served one while we work.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Pages that moved. Old links and bookmarks keep working.
  redirects: async () => [
    { source: "/app/save", destination: "/app/lend", permanent: false },
    { source: "/app/borrow", destination: "/app/lend?do=borrow", permanent: false },
    { source: "/app/halal", destination: "/app/stocks?tab=halal", permanent: false },
    { source: "/app/add", destination: "/app/money", permanent: false },
  ],
  headers: async () => [{
    source: "/:path*",
    headers: [
      // These two let the browser use several processor cores to seal an amount: about 10 seconds instead of 25 the first time.
      // The second one used to be Cross-Origin-Embedder-Policy, which also blocked the locked window that Google and email wallets live in.
      // Chrome and Edge know the newer rule. Firefox and Safari don't, so the first seal takes them the full 25 seconds.
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      { key: "Document-Isolation-Policy", value: "isolate-and-require-corp" },
      // Nobody may show this app inside their own page and trick someone into clicking. The only pages it may show inside itself are
      // the wallet service's, and the "are you a person" check that service can ask for.
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; frame-src https://auth.privy.io https://challenges.cloudflare.com; object-src 'none'; base-uri 'self'; form-action 'self'" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      // Always https after the first visit. Browsers ignore this on a plain http address, such as localhost.
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ],
  }],
  webpack: (config) => {
    // Optional parts of our wallet libraries that this app never uses.
    config.externals.push("pino-pretty", "lokijs", "encoding");
    config.resolve.alias["@farcaster/mini-app-solana"] = false;
    return config;
  },
};
export default nextConfig;
