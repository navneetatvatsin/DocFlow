/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Document uploads go through server actions; Vercel caps request bodies at ~4.5 MB.
    serverActions: { bodySizeLimit: '4.5mb' },
  },
};

export default nextConfig;
