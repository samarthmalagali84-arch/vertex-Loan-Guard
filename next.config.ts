import type { NextConfig } from 'next';

const configuredBackendUrl = (process.env.BACKEND_INTERNAL_URL || '').trim().replace(/\/+$/, '');
const isDev = process.env.NODE_ENV === 'development';
const useIntegratedApi = process.env.USE_INTEGRATED_API === 'true';

const externalBackendOrigin =
  configuredBackendUrl || (isDev && !useIntegratedApi ? 'http://127.0.0.1:3050' : '');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['three', '@react-three/fiber', '@react-three/drei'],
  serverExternalPackages: [
    'dotenv',
    'express',
    'cors',
    'pg',
    'pg-pool',
    'pg-native',
    'pg-protocol',
    'pg-types',
    'pg-connection-string',
    'better-sqlite3',
    'multer',
    'adm-zip',
    'pdf-parse',
    'groq-sdk',
    '@google/genai',
    'google-play-scraper',
  ],
  outputFileTracingIncludes: {
    '/api/\\[...slug\\]': [
      './backend/server.js',
      './backend/database/**/*',
      './backend/middleware/**/*',
      './backend/routes/**/*',
      './backend/services/**/*',
      './knowledge_base/**/*',
      './ml_engine/data/authoritative/**/*',
      './ml_engine/data/manifests/**/*',
      './ml_engine/data/processed/app_risk_signals/killerloanapps_storefront_signals.csv',
      './node_modules/@google/genai/dist/node/index.cjs',
    ],
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**' },
    ],
  },
  async rewrites() {
    if (!externalBackendOrigin) {
      return [];
    }

    return [
      {
        source: '/api/:path((?!contact$).*)',
        destination: `${externalBackendOrigin}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
