import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Permite abrir el servidor de desarrollo desde el celular por la red local (http://192.168.x.x:3000)
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local"],
  // El dominio oficial es tulazo.me: el de vercel.app redirige conservando la ruta
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "lazo-calendar.vercel.app" }],
        destination: "https://tulazo.me/:path*",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
