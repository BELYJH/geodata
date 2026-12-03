import fs from "node:fs";
import path from "node:path";
import { config as loadEnv } from "dotenv";
import type { NextConfig } from "next";

/**
 * Las variables de entorno viven en la raíz del repositorio, fuera de
 * `frontend/` y `backend/`. Se cargan aquí para que el servidor de Next y las
 * reescrituras hacia la API compartan la misma configuración.
 */
for (const candidate of [path.resolve(process.cwd(), ".env"), path.resolve(process.cwd(), "../.env")]) {
  if (fs.existsSync(candidate)) {
    loadEnv({ path: candidate, quiet: true });
    break;
  }
}

const backendUrl = process.env.BACKEND_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  env: {
    BACKEND_URL: backendUrl,
  },
  experimental: {
    // El proxy interno de Next recorta los cuerpos de petición a 10 MB por
    // defecto, lo que rompía la subida de Excel grandes (2017: 11,5 MB,
    // 2024: 15,6 MB). Se eleva al mismo límite que acepta el backend (600 MB).
    middlewareClientMaxBodySize: "600mb",
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
