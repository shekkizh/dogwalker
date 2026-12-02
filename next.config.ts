import type { NextConfig } from 'next';

const nextConfig: NextConfig =
  process.env.WILLOWBROOK_STATIC === '1'
    ? { output: 'export' }
    : {
        async redirects() {
          return [
            { source: '/walk', destination: '/', permanent: true },
            { source: '/walk.html', destination: '/', permanent: true },
          ];
        },
      };

export default nextConfig;
