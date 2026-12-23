/** @type {import('next').NextConfig} */
const nextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/photo-1600210492486-724fe5c67fb0",
        search: "?auto=format&fit=crop&w=1600&q=85",
      },
    ],
  },
};

export default nextConfig;
