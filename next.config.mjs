/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Document uploads go through server actions; Vercel caps request bodies at ~4.5 MB.
    serverActions: { bodySizeLimit: '4.5mb' },
    // Keep visited/prefetched pages for 30 s so moving between pages is instant.
    // Any action (approve, upload, share…) refreshes the data straight away.
    staleTimes: { dynamic: 30, static: 300 },
  },
};

export default nextConfig;
