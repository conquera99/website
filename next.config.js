const compilerOptions = {
  removeConsole: {
    exclude: ['error'],
  },
};

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  productionBrowserSourceMaps: true,
  images: {
    // Two steps between 384 and 640, so a phone at 2× is not forced up to 640w.
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384, 448, 576],
    // 65 for small grid thumbnails; 75 for the hero and the full-screen lightbox.
    qualities: [65, 75],
  },
  compiler: process.env.NODE_ENV === 'production' ? compilerOptions : {},
};

module.exports = nextConfig;
