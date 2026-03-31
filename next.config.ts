import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  eslint: {
    ignoreDuringBuilds: true, // ESLint errors don't block production builds
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'img.icons8.com',
      },
      {
        protocol: 'https',
        hostname: 'upload.wikimedia.org',
      },
      {
        protocol: 'https',
        hostname: 'developer.apple.com',
      },
      {
        protocol: 'https',
        hostname: 'sarkariparcha.in',
      },
      {
        protocol: 'https',
        hostname: 'cms.sarkariparcha.in',
      },
    ],
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },
  env: {
    SITE_URL: process.env.SITE_URL || "https://sarkariparcha.in",
    SITE_NAME: process.env.SITE_NAME || "Sarkari Parcha",
    CMS_URL: process.env.CMS_URL || "https://cms.sarkariparcha.in",
  },
  experimental: {
    serverActions: {
      allowedOrigins: ["sarkariparcha.in", "cms.sarkariparcha.in", "localhost:3000", "localhost:3001"],
      bodySizeLimit: '50mb', // Increase body size limit for file uploads
    },
  },
  async rewrites() {
    const cmsUrl = process.env.CMS_URL || 'https://cms.sarkariparcha.in';
    return [
      {
        source: '/cms/:path*',
        destination: `${cmsUrl}/:path*`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://www.googletagmanager.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: https: blob:",
              "font-src 'self' data: https://fonts.gstatic.com",
              "connect-src 'self' https://apis.google.com https://identitytoolkit.googleapis.com https://www.google-analytics.com https://firestore.googleapis.com",
              "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join('; ')
          },
        ],
      },
      {
        // Allow API routes to be framed for PDF viewing
        source: '/api/free-materials/:path*/view',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
        ],
      },
      {
        // Allow API routes to be framed for PDF viewing
        source: '/api/current-affairs/:path*/view',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
