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
  serverExternalPackages: ['sharp'],
  // Old pages, now part of the album
  async redirects() {
    return [
      { source: '/add-partner', destination: '/', permanent: false },
      { source: '/invite/:token', destination: '/', permanent: false },
    ]
  },
}

module.exports = nextConfig
