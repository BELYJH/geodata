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
