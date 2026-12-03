# syntax=docker/dockerfile:1
#
# Imagen única de GEODATA: API Express (4000) + frontend Next.js (3000)
# en un solo contenedor, con PostgreSQL externo vía docker-compose.

FROM node:22-bookworm-slim

# Sistema ANTES de instalar dependencias:
#  - openssl/ca-certificates: motor de Prisma (detecta debian-openssl-3.0.x)
#  - procps: `ps`, que necesita concurrently para orquestar API + frontend
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates procps \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Dependencias primero para aprovechar la caché entre construcciones
COPY package.json package-lock.json ./
RUN npm ci

# Código fuente
COPY . .

# Prisma Client + compilación de Next.js
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

ENV NODE_ENV=production
EXPOSE 3000 4000

# Al arrancar: crea el esquema (idempotente), las vistas auxiliares, los
# centroides de los países para el mapa y levanta API + frontend con `npm start`.
CMD ["sh", "-c", "npx prisma db push --schema database/prisma/schema.prisma --skip-generate && npm run db:setup && npm run db:enrich && npm start"]
