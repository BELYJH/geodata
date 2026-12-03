# GEODATA

Observatorio analítico del comercio exterior boliviano construido sobre los microdatos anuales del Instituto Nacional de Estadística (INE). Permite explorar exportaciones e importaciones por gestión, mes, socio comercial, capítulo arancelario, producto NANDINA y departamento, además de cargar nuevos archivos Excel con detección automática del flujo.

## Stack

| Capa | Tecnología |
| --- | --- |
| Interfaz | Next.js 15 (App Router), React 19, TypeScript |
| Estilos | Tailwind CSS 3 con sistema de diseño editorial propio |
| Tipografía | Manrope, Fraunces e IBM Plex Mono autoalojadas con `next/font/local` |
| Visualización | SVG con `d3-geo` + `topojson-client`, Recharts |
| API | Express + Multer (proceso Node independiente) |
| Persistencia | PostgreSQL 18 + Prisma 6 |
| Ingesta | ExcelJS en streaming, `COPY` con `pg-copy-streams` |
| Geografía | `world-atlas`, `i18n-iso-countries` |

## Estructura del proyecto

```
.
├── frontend/                  # Vistas: Next.js (solo presentación)
│   ├── src/app/               # Rutas y páginas (Server Components)
│   ├── src/components/        # Componentes de interfaz
│   ├── src/lib/               # Cliente HTTP de la API, formato y constantes
│   ├── src/types/             # Contratos de respuesta de la API
│   ├── next.config.ts         # Rewrites /api/* → backend
│   ├── tailwind.config.ts
│   └── tsconfig.json
│
├── backend/                   # API y lógica de negocio
│   ├── src/server.ts          # Servidor Express, rutas y errores
│   ├── src/controllers/       # Casos de uso (analítica y cargas)
│   ├── src/models/            # Repositorio SQL de analítica
│   ├── src/etl/               # Cabeceras, parser Excel y cargador
│   ├── src/db/                # Pool de PostgreSQL y Prisma Client
│   ├── src/env.ts             # Carga el .env de la raíz
│   └── scripts/               # ETL por lotes y enriquecimiento geográfico
│
├── database/                  # Base de datos
│   ├── prisma/schema.prisma   # Modelo relacional (3FN)
│   ├── sql/                   # Índices y mantenimiento de hechos
│   └── scripts/               # Creación de vistas y refresco
│
├── docs/                      # Arquitectura, modelo y normalización
├── Dockerfile                 # Imagen única: API Express + frontend Next.js
├── docker-compose.yml         # Orquestación: app + PostgreSQL 18
├── .dockerignore
├── .env                       # Variables de entorno (raíz, fuera del código)
├── .env.example
└── package.json               # Dependencias y orquestación
```

### Variables de entorno

El archivo `.env` vive en la **raíz del repositorio**, por seguridad y para que no se mezcle con el código de `backend/` ni de `frontend/`. Ambos procesos lo cargan explícitamente:

- `backend/src/env.ts` lo resuelve desde `backend/src`.
- `frontend/next.config.ts` lo resuelve desde el directorio de ejecución.
- Los scripts de `database/` lo resuelven desde `database/scripts`.

Contenido esperado:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/comex_bolivia?schema=public"
BACKEND_PORT=4000
BACKEND_URL="http://localhost:4000"
CORS_ORIGIN="http://localhost:3000"
```

## Requisitos

- Node.js 20 o superior.
- PostgreSQL 14 o superior con una base vacía.
- Los archivos Excel del INE (no se distribuyen con el repositorio).

## Docker

Es la forma más sencilla de correr el sistema en otra máquina: **solo requiere
Docker**, sin instalar Node ni PostgreSQL.

```bash
docker compose up --build
```

| Servicio | URL / acceso |
| --- | --- |
| Interfaz | http://localhost:3000 |
| API | http://localhost:4000 |
| PostgreSQL 18 | interna, en el volumen `geodata_pgdata` |

Al arrancar, el contenedor crea el esquema (Prisma), las vistas auxiliares y
los centroides de los países del mapa. La base **nace vacía**; hay dos formas
de cargar los microdatos del INE:

```bash
# A) Desde la interfaz: http://localhost:3000/importar
# B) Montando la carpeta de datos (ver el volumen comentado en
#    docker-compose.yml) y ejecutando el ETL masivo:
docker compose exec app npm run import:all
```

Después de cargar datos, refresca las coordenadas del mapa y el resumen anual:

```bash
docker compose exec app npm run db:enrich
```

Comandos útiles:

```bash
docker compose logs -f app    # seguimiento en vivo de API + frontend
docker compose down           # detener (los datos persisten en el volumen)
docker compose down -v        # detener y borrar la base de datos
```

## Puesta en marcha

```bash
# 1. Dependencias
npm install

# 2. Variables de entorno
copy .env.example .env
# edita DATABASE_URL si tu instancia local usa otro usuario o puerto

# 3. Esquema y objetos auxiliares
npm run db:push
npm run db:setup

# 4. Datos geográficos del mapa
npm run db:enrich

# 5. Frontend + backend en paralelo
npm run dev
```

- Interfaz: `http://localhost:3000`
- API: `http://localhost:4000`

En desarrollo también se pueden levantar por separado con `npm run dev:web` y `npm run dev:api`.

## Producción

```bash
npm run build
npm start
```

`npm start` levanta la API y el frontend con `concurrently`. Las tipografías se sirven desde `frontend/src/app/fonts`, por lo que la compilación no depende de Google Fonts ni de la red.

## Carga de datos

### Desde la interfaz

`/importar` acepta archivos `.xlsx` o `.xlsm`, detecta si corresponden a exportaciones o importaciones a partir de las cabeceras y procesa el archivo en segundo plano. El navegador envía el archivo a `/api/imports`; Next lo reescribe hacia el backend, que lo almacena, detecta el flujo y ejecuta el ETL. La pantalla muestra el avance por etapas y el historial de cargas.

### Desde la línea de comandos

```bash
# Todos los archivos pendientes de ambas carpetas
npm run import:all

# Solo importaciones o solo exportaciones
npm run import:all -- --only=imports
npm run import:all -- --only=exports

# Un año puntual
npm run import:all -- --only=imports --year=2024

# Un archivo individual (detecta el flujo automáticamente)
npm run import:file -- "BD DEL INE/IMPORTACIONES/IMPORTACIONES_2024p.xlsx"
```

El importador es reanudable: omite los archivos que ya tienen una carga `COMPLETED` con el mismo nombre.

## Páginas

| Ruta | Contenido |
| --- | --- |
| `/` | Portada con cobertura del sistema y elección de fuente |
| `/exportaciones` | Panel analítico de exportaciones (FOB) |
| `/importaciones` | Panel analítico de importaciones (CIF) |
| `/importar` | Carga de archivos, detección y historial |
| `/modelo` | Diagrama entidad-relación, normalización y decisiones de diseño |

## API

El backend expone estas rutas en `http://localhost:4000`. El frontend las consume desde el servidor y el navegador las alcanza mediante el rewrite `/api/*` de Next, de modo que no hay peticiones cross-origin en la interfaz.

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/health` | Estado del servicio |
| `GET` | `/api/overview` | Cobertura y resumen por flujo |
| `GET` | `/api/analytics/:flow` | Analítica filtrada (`EXPORT` o `IMPORT`) |
| `GET` | `/api/model/stats` | Conteos del modelo |
| `GET` | `/api/imports` | Últimos lotes y totales |
| `POST` | `/api/imports` | Recibe un Excel en el campo `file`; responde `202` |
| `GET` | `/api/imports/:id` | Estado, etapa y métricas de un lote |

## Verificación

```bash
npm run typecheck   # backend y scripts de base de datos
npm run build       # Prisma Client + compilación de Next
```

## Documentación

- [Arquitectura](docs/arquitectura.md)
- [Modelo entidad-relación](docs/modelo-er.md)
- [Normalización](docs/normalizacion.md)

## Notas sobre los datos

- Los archivos del INE cambian de estructura entre décadas; el mapeo de columnas es semántico, no posicional.
- La gestión en curso se marca como **parcial** para no compararla con años cerrados.
- Los valores monetarios se conservan en dólares corrientes, tal como los publica el INE.
- Los archivos sin microdatos (diccionarios, resúmenes pivotados o libros vacíos) se excluyen explícitamente del cargador masivo.
