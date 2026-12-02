import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['three', '@react-three/fiber', '@react-three/drei'],
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
    ],
  },
  async rewrites() {
    return [
      // Authentication API proxy
      {
        source: '/api/auth/:path*',
        destination: 'http://127.0.0.1:3050/api/auth/:path*',
      },
      // Proxy calls to existing Express API endpoints
      {
        source: '/api/analyze/:path*',
        destination: 'http://127.0.0.1:3050/api/analyze/:path*',
      },
      {
        source: '/api/applications/:path*',
        destination: 'http://127.0.0.1:3050/api/applications/:path*',
      },
      {
        source: '/api/scan/:path*',
        destination: 'http://127.0.0.1:3050/api/scan/:path*',
      },
      {
        source: '/api/scan/:path*',
        destination: 'http://127.0.0.1:3050/api/scan/:path*',
      },
      {
        source: '/api/scans/:path*',
        destination: 'http://127.0.0.1:3050/api/scans/:path*',
      },
      {
        source: '/api/loan-analysis/:path*',
        destination: 'http://127.0.0.1:3050/api/loan-analysis/:path*',
      },
      {
        source: '/api/lenders/:path*',
        destination: 'http://127.0.0.1:3050/api/lenders/:path*',
      },
      {
        source: '/api/partners/:path*',
        destination: 'http://127.0.0.1:3050/api/partners/:path*',
      },
      {
        source: '/api/reports/:path*',
        destination: 'http://127.0.0.1:3050/api/reports/:path*',
      },
      {
        source: '/api/trust/:path*',
        destination: 'http://127.0.0.1:3050/api/trust/:path*',
      },
      {
        source: '/api/student/:path*',
        destination: 'http://127.0.0.1:3050/api/student/:path*',
      },
      {
        source: '/api/threats/:path*',
        destination: 'http://127.0.0.1:3050/api/threats/:path*',
      },
      {
        source: '/api/research/:path*',
        destination: 'http://127.0.0.1:3050/api/research/:path*',
      },
      {
        source: '/api/chat/:path*',
        destination: 'http://127.0.0.1:3050/api/chat/:path*',
      },
      {
        source: '/api/chat',
        destination: 'http://127.0.0.1:3050/api/chat',
      },
      {
        source: '/api/messages/:path*',
        destination: 'http://127.0.0.1:3050/api/messages/:path*',
      },
      {
        source: '/api/apk/:path*',
        destination: 'http://127.0.0.1:3050/api/apk/:path*',
      },
      {
        source: '/api/calls/:path*',
        destination: 'http://127.0.0.1:3050/api/calls/:path*',
      },
      {
        source: '/api/loans/:path*',
        destination: 'http://127.0.0.1:3050/api/loans/:path*',
      },
      {
        source: '/api/account/:path*',
        destination: 'http://127.0.0.1:3050/api/account/:path*',
      },
      {
        source: '/api/health',
        destination: 'http://127.0.0.1:3050/api/health',
      },
      {
        source: '/api/models',
        destination: 'http://127.0.0.1:3050/api/models',
      },
      {
        source: '/api/datasets',
        destination: 'http://127.0.0.1:3050/api/datasets',
      },
      {
        source: '/api/:path*',
        destination: 'http://127.0.0.1:3050/api/:path*',
      },
    ];
  },
};

export default nextConfig;
