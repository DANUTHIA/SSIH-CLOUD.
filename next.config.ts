import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        port: "",
        pathname: "/photo-1524661135-423995f22d0b",
        search: "",
      },
    ],
  },
};

export default nextConfig;
