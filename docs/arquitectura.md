# Arquitectura

## Separación física

El repositorio se divide en tres carpetas de código y una configuración común en la raíz:

```
frontend/    Next.js: páginas, componentes y cliente de la API
backend/     Express: rutas, controladores, modelos SQL y ETL
database/    Prisma, SQL de mantenimiento y scripts de base de datos
.env         Variables de entorno en la raíz (fuera del código)
```

El frontend no importa código del backend ni accede a PostgreSQL: consume la API HTTP. El backend es el único proceso que conoce Prisma, el pool de PostgreSQL y el pipeline de carga. La base de datos se versiona como esquema y SQL independiente.

## Visión general

La aplicación sigue una separación MVC explícita entre los tres bloques:

```
┌─────────────────────────────────────────────────────────────┐
│ Vistas          frontend/src/app/** · frontend/src/components│
│                 Renderizado de servidor y componentes cliente│
├─────────────────────────────────────────────────────────────┤
│ Controladores   backend/src/controllers/** · backend/src/server│
│                 Casos de uso, validación y orquestación      │
├─────────────────────────────────────────────────────────────┤
│ Modelos         backend/src/models/** · backend/src/etl/**   │
│                 Prisma, SQL analítico y pipeline de ingesta  │
├─────────────────────────────────────────────────────────────┤
│ Datos           database/prisma · PostgreSQL 18              │
└─────────────────────────────────────────────────────────────┘
```

### Vistas

- `frontend/src/app/page.tsx`: portada con cobertura y elección de fuente.
- `frontend/src/app/exportaciones/page.tsx` y `frontend/src/app/importaciones/page.tsx`: paneles analíticos. Son Server Components que leen `searchParams` y consultan la API.
- `frontend/src/app/importar/page.tsx`: carga de archivos e historial.
- `frontend/src/app/modelo/page.tsx`: documentación viva del modelo.
- `frontend/src/lib/api.ts`: cliente HTTP tipado hacia el backend.
- `frontend/src/components/**`: componentes de presentación. Solo `trade-map`, `trend-chart`, `filter-bar`, `records-table` e `import-panel` son cliente, porque requieren interacción o estado local.

### Controladores

- `backend/src/server.ts`: servidor Express, CORS, reescritura de errores y montaje de rutas.
- `analytics.controller.ts`: normaliza filtros, elige la tabla de hechos y compone la respuesta analítica.
- `imports.controller.ts`: valida el archivo recibido por Multer, detecta el flujo con una lectura parcial, crea el lote y lanza el procesamiento en segundo plano.

### Modelos

- `database/prisma/schema.prisma`: definición del modelo relacional.
- `analytics.repository.ts`: todo el SQL de lectura (KPIs, series, rankings, mapa, registros paginados y estadísticas del modelo). Usa `pg` directamente porque las consultas son agregaciones que Prisma no expresa con comodidad.
- `etl/headers.ts`: diccionario de patrones para reconocer cabeceras del INE.
- `etl/parse.ts`: lectura de Excel en streaming y escritura de un CSV canónico.
- `etl/load.ts`: carga transaccional a PostgreSQL.

## Flujo de una consulta analítica

1. La página recibe `searchParams` y llama a `getAnalyticsPage` de `frontend/src/lib/api.ts`.
2. El cliente HTTP solicita `GET /api/analytics/:flow` al backend (o `/api/...` en el navegador, que Next reescribe).
3. El controlador valida y tipa los filtros (`year`, `month`, `country`, `chapter`, `department`, `page`).
4. El repositorio construye una cláusula `WHERE` parametrizada y ejecuta en paralelo KPIs, serie, rankings, mapa y registros.
5. Los resultados se transforman a tipos compartidos y se entregan a los componentes.
6. Las respuestas se memorizan en proceso durante 30 segundos para evitar repetir agregaciones costosas sobre millones de filas.

## Flujo de una carga

```
Archivo .xlsx
   │
   ├─ 1. Detección     ExcelJS lee las primeras filas de cada hoja.
   │                   Se puntúan las cabeceras contra los patrones del INE.
   │                   Resultado: EXPORT o IMPORT + confianza.
   │
   ├─ 2. Parseo        Lectura en streaming, normalización de valores
   │                   (fechas, decimales, códigos) y escritura de CSV.
   │
   ├─ 3. Staging       CREATE TEMP TABLE + COPY FROM STDIN.
   │                   Todo ocurre dentro de una transacción.
   │
   ├─ 4. Dimensiones   Upsert por clave natural (país, NANDINA, aduana,
   │                   departamento, zona, bloque, medio, vía...).
   │
   ├─ 5. Hechos        INSERT ... SELECT desde el staging hacia
   │                   export_record o import_record.
   │
   └─ 6. Cierre        Actualización del lote, refresco de vistas
                       materializadas e invalidación de caché.
```

Un bloqueo de asesor (`pg_advisory_lock`) impide que dos cargas masivas se ejecuten a la vez. Si el proceso se interrumpe, el lote queda en `PROCESSING`; el cargador masivo lo detecta y lo reemplaza al reintentar el mismo archivo.

## Decisiones técnicas

### SQL directo para analítica

Las consultas combinan filtros opcionales, agregaciones y `LIMIT` sobre tablas de más de nueve millones de filas. Escribirlas en SQL permite controlar índices, planes de ejecución y agregaciones condicionales sin perder legibilidad.

### Vistas materializadas

`mv_flow_year` resume registros, valor, peso, países y meses por flujo y gestión. Alimenta la portada y la selección del año por defecto. Se refresca al finalizar cada carga.

### Mapa propio en SVG

El mapa no usa un proveedor de mapas ni teselas externas. `world-atlas` aporta la geometría de países en TopoJSON, `topojson-client` la convierte a GeoJSON y `d3-geo` proyecta con `geoNaturalEarth1`. Los arcos y burbujas se calculan en el cliente a partir de coordenadas normalizadas en la tabla `country`, de modo que el mapa funciona sin conexión y sin costos por petición.

La vista admite acercamiento con rueda o botones, desplazamiento por arrastre y restablecimiento. El zoom se aplica como una transformación del grupo SVG, sin volver a proyectar la geometría ni solicitar datos al servidor. Cada país y burbuja conserva su enlace de filtrado por socio comercial.

### Tipografía autoalojada

Manrope, Fraunces e IBM Plex Mono se sirven desde `frontend/src/app/fonts` mediante `next/font/local`. La compilación no descarga fuentes de Google, de modo que el build funciona sin red y la aplicación no depende de terceros en tiempo de ejecución.

### Streaming de Excel

Los archivos del INE superan los 100 MB y contienen cientos de miles de filas. ExcelJS se usa en modo streaming y el resultado se copia a PostgreSQL con `COPY`, evitando cargar el libro completo en memoria o ejecutar un `INSERT` por fila.

## Despliegue

La aplicación requiere dos procesos Node persistentes (no funciona como export estático):

- **Frontend**: `next start` en el puerto 3000. Solo renderiza vistas y consulta la API.
- **Backend**: Express con el pipeline ETL y el acceso a PostgreSQL en el puerto 4000.

El frontend reescribe `/api/*` hacia el backend, por lo que el navegador mantiene un único origen. La API también admite CORS directo para herramientas externas.

Variables necesarias, siempre en el `.env` de la raíz:

```env
DATABASE_URL=postgresql://usuario:clave@host:5432/comex_bolivia?schema=public
BACKEND_PORT=4000
BACKEND_URL=http://localhost:4000
CORS_ORIGIN=http://localhost:3000
```
