/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/sign/**',
      },
    ],
  },
  experimental: {
    serverComponentsExternalPackages: ['sharp'],
  },
  // Allow up to 55 MB request bodies (our 50 MB cap + overhead)
  api: {
    bodyParser: {
      sizeLimit: '55mb',
    },
  },
}

module.exports = nextConfig
