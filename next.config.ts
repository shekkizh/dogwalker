import type { NextConfig } from 'next';

const nextConfig: NextConfig =
  process.env.WILLOWBROOK_STATIC === '1' ? { output: 'export' } : {};

export default nextConfig;
