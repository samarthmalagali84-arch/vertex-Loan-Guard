import type { NextConfig } from 'next';

const configuredBackendUrl = (process.env.BACKEND_INTERNAL_URL || '').trim().replace(/\/+$/, '');
const isDev = process.env.NODE_ENV === 'development';
const useIntegratedApi = process.env.USE_INTEGRATED_API === 'true';

const externalBackendOrigin =
  configuredBackendUrl || (isDev && !useIntegratedApi ? 'http://127.0.0.1:3050' : '');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  experimental: {
    proxyTimeout: 120000,
  },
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
    '@vercel/blob',
    'pdf-parse',
    'pdfjs-dist',
    'mammoth',
    'pdfkit',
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
      './ml_engine/data/processed/android_security/mh_100k_ioc_index.json',
      './ml_engine/data/processed/caller_spam/caller_threat_intelligence.csv',
      './datasets/phishing_urls/phishtank/phishtank_online_valid.csv',
      './ml_engine/models/registry.json',
      './ml_engine/models/**/metadata.json',
      './ml_engine/models/**/metrics.json',
      './node_modules/.pnpm/pdfkit*/node_modules/pdfkit/js/standard-fonts/**/*',
      './node_modules/.pnpm/pdf-parse*/node_modules/pdf-parse/dist/**/*',
      './node_modules/.pnpm/pdfjs-dist*/node_modules/pdfjs-dist/legacy/build/**/*',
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
