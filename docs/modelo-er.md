# Modelo entidad-relación

El modelo separa **dimensiones compartidas**, **clasificaciones de producto**, **dos tablas de hechos** y una tabla de **control de carga**. Exportaciones e importaciones comparten las dimensiones que describen el mismo concepto (país, período, departamento, aduana, producto), pero conservan hechos separados porque sus métricas y atributos no son equivalentes.

## Diagrama

```mermaid
erDiagram
  data_source ||--o{ export_record : "origen"
  data_source ||--o{ import_record : "origen"
  data_source ||--o{ import_batch : "origen"

  period ||--o{ export_record : "year, month"
  period ||--o{ import_record : "year, month"

  country ||--o{ export_record : "destino"
  country ||--o{ import_record : "origen"

  customs_office ||--o{ export_record : "aduana"
  customs_office ||--o{ import_record : "aduana"
  department ||--o{ customs_office : "ubica"
  department ||--o{ export_record : "departamento"
  department ||--o{ import_record : "departamento"

  geoeconomic_zone ||--o{ export_record : "zona"
  geoeconomic_zone ||--o{ import_record : "zona"
  trade_bloc ||--o{ export_record : "bloque"
  trade_bloc ||--o{ import_record : "bloque"
  transport_mode ||--o{ export_record : "medio"
  transport_mode ||--o{ import_record : "medio"
  route ||--o{ export_record : "vía"
  route ||--o{ import_record : "vía"

  nandina_chapter ||--o{ nandina : "agrupa"
  nandina_section ||--o{ nandina : "agrupa"
  nandina ||--o{ export_record : "producto"
  nandina ||--o{ import_record : "producto"

  cuci ||--o{ export_record : "clasificación"
  cuci ||--o{ import_record : "clasificación"
  gce ||--o{ export_record : "clasificación"
  gce ||--o{ import_record : "clasificación"
  ciiu ||--o{ export_record : "clasificación"
  ciiu ||--o{ import_record : "clasificación"
  cuode ||--o{ import_record : "clasificación"
  customs_flow ||--o{ export_record : "flujo"
  economic_activity ||--o{ export_record : "actividad"
  trade_category ||--o{ export_record : "categoría"

  import_batch ||--o{ export_record : "trazabilidad"
  import_batch ||--o{ import_record : "trazabilidad"
```

## Entidades

### Dimensiones compartidas

| Entidad | Clave | Atributos | Rol |
| --- | --- | --- | --- |
| `data_source` | `id` | `code`, `name`, `institution` | Fuente institucional (INE) |
| `period` | `(year, month)` | — | Período de referencia |
| `country` | `code` | `name`, `iso2`, `iso3`, `iso_numeric`, `latitude`, `longitude` | Socio comercial |
| `department` | `code` | `name` | Departamento boliviano |
| `customs_office` | `id` | `scope`, `code`, `name`, `department_code` | Aduana; `scope` separa catálogos de exportación e importación |
| `geoeconomic_zone` | `id` | `code`, `name` | Zona geoeconómica |
| `trade_bloc` | `id` | `name` | Bloque o tratado comercial |
| `transport_mode` | `id` | `scope`, `code`, `name` | Medio de transporte |
| `route` | `id` | `scope`, `code`, `name` | Vía de salida o entrada |

### Clasificaciones

| Entidad | Clave | Atributos | Uso |
| --- | --- | --- | --- |
| `nandina_chapter` | `code` | `description` | Capítulo arancelario |
| `nandina_section` | `code` | `description` | Sección arancelaria |
| `nandina` | `code` | `description`, `chapter_code`, `section_code` | Producto de 10 dígitos |
| `cuci` | `code` | `description` | Clasificación uniforme de comercio internacional |
| `gce` | `code` | `description` | Grandes categorías económicas |
| `ciiu` | `code` | `description` | Actividad económica |
| `cuode` | `code` | `description` | Clasificación por uso o destino (importaciones) |
| `economic_activity` | `code` | `classification`, `description` | Actividad del exportador |
| `trade_category` | `code` | `description`, `group_name` | Categoría comercial de exportación |
| `customs_flow` | `code` | `name` | Flujo aduanero declarado |

### Hechos

| Entidad | Métricas | Dimensiones |
| --- | --- | --- |
| `export_record` | `fob_value_usd`, `gross_weight_kg`, `net_weight_kg`, `fine_weight_kg` | período, país de destino, aduana, zona, bloque, medio, vía, departamento, NANDINA, CUCI, GCE, CIIU, actividad, categoría, flujo |
| `import_record` | `cif_value_usd`, `fob_value_usd`, `cif_value_bob`, `duties_bob`, `gross_weight_kg` | período, país de origen, aduana, zona, bloque, medio, vía, departamento, NANDINA, CUODE, CUCI, GCE, CIIU |

### Control de carga

`import_batch` registra cada archivo procesado: nombre, tamaño, flujo detectado, estado, etapa, filas leídas/importadas/omitidas, error y marcas de tiempo. Los hechos guardan `source_batch_id` para poder rastrear su procedencia y revertir una carga si fuera necesario.

## Cardinalidades

| Relación | Cardinalidad | Regla |
| --- | --- | --- |
| `period` → hechos | 1 : N | Todo hecho pertenece a un período válido |
| `country` → hechos | 1 : N | País obligatorio en ambos hechos |
| `nandina` → hechos | 1 : N | Producto obligatorio |
| `customs_office` → hechos | 1 : N | Aduana opcional según la fuente |
| `department` → hechos | 1 : N | Departamento opcional |
| `import_batch` → hechos | 1 : N | Trazabilidad; se conserva el lote aunque se elimine la referencia |
| `nandina_chapter` → `nandina` | 1 : N | Jerarquía arancelaria |
| `nandina_section` → `nandina` | 1 : N | Jerarquía arancelaria |

## Claves y convenciones

- Las dimensiones con código estable del INE usan **clave natural** (`country.code`, `nandina.code`, `department.code`). Esto evita duplicados entre archivos de distintos años.
- Las entidades cuyo código solo es único dentro de un ámbito usan **clave subrogada** más una restricción `(scope, code)` (`customs_office`, `transport_mode`, `route`).
- `period` usa clave compuesta `(year, month)` porque un año y un mes identifican el período sin ambigüedad.
- Los hechos usan `BIGINT` autoincremental como clave primaria.
- Los nombres y descripciones viven solo en su dimensión; los hechos guardan únicamente la referencia.
- `country` incorpora códigos ISO y coordenadas para el mapa, sin alterar los códigos originales del INE.

## Índices

Los hechos tienen índices compuestos por los filtros más frecuentes:

- `(year, month)` para series y filtros temporales.
- `(year, country_code)` y `(year, nandina_code)` para rankings por gestión.
- `country_code`, `nandina_code`, `department_code` y `customs_office_id` para filtros puntuales.
- `source_batch_id` para auditoría y reversión.

Los índices de los hechos se eliminan temporalmente durante la carga masiva y se reconstruyen al finalizar, porque mantenerlos durante millones de inserciones multiplica el tiempo de importación.
