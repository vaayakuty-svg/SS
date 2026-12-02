/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The API key must never reach the browser; it is only read in server code.
  poweredByHeader: false,
};

export default nextConfig;
