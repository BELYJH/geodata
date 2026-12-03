# Normalización

El modelo está en **tercera forma normal (3FN)**. Cada tabla representa un único concepto, cada atributo depende de la clave completa y no existen dependencias transitivas entre atributos no clave.

## Primera forma normal (1FN)

**Regla:** todos los atributos son atómicos y no existen grupos repetidos.

Los microdatos del INE llegan en una fila por operación, pero con columnas que mezclan códigos, descripciones y metadatos. En el modelo:

- Una fila de `export_record` representa **una operación de exportación**, no un resumen mensual.
- Una fila de `import_record` representa **una operación de importación**.
- No hay listas de países, productos o meses dentro de una celda.
- El período se separa en `year` y `month`; no se almacena como texto `"2024-03"`.
- Los códigos y sus descripciones se separan en tablas distintas; una celda nunca contiene `"105 - BRASIL"`.

Ejemplo de violación evitada:

```
❌ export_record(country = "105 - BRASIL.", products = "NANDINA1, NANDINA2")
✅ export_record(country_code = "105", nandina_code = "2710111000")
```

## Segunda forma normal (2FN)

**Regla:** todo atributo no clave depende de la clave completa, no de una parte.

- En `period(year, month)` no hay atributos que dependan solo de `year` o solo de `month`.
- En las tablas de hechos, todos los atributos dependen de la operación completa (`id`), no de una combinación parcial de dimensiones.
- Las dimensiones usan una clave simple (`country.code`, `nandina.code`) o una clave compuesta justificada (`period`).
- `nandina` depende de su código de producto; el capítulo y la sección se referencian mediante `chapter_code` y `section_code`, no se copian en cada hecho.

Ejemplo de violación evitada:

```
❌ export_record(year, month, country_code, country_name, chapter_description)
✅ export_record(year, month, country_code, nandina_code)
   country(name) · nandina_chapter(description)
```

## Tercera forma normal (3FN)

**Regla:** ningún atributo no clave depende transitivamente de otro atributo no clave.

- `country.name`, `iso2`, `iso3`, `iso_numeric`, `latitude` y `longitude` dependen únicamente de `country.code`.
- `nandina.description` depende de `nandina.code`; `chapter_code` y `section_code` son claves foráneas, no descripciones repetidas.
- `customs_office.name` y `department_code` dependen de la aduana, no del hecho.
- Las métricas (`fob_value_usd`, `cif_value_usd`, pesos, derechos) dependen de la operación y no de una dimensión.
- `import_batch` concentra los metadatos de la carga; los hechos solo guardan `source_batch_id`.

Ejemplo de violación evitada:

```
❌ export_record(nandina_code, nandina_description, chapter_code, chapter_description)
✅ export_record(nandina_code)
   nandina(code, description, chapter_code, section_code)
   nandina_chapter(code, description)
   nandina_section(code, description)
```

## Dependencias funcionales principales

| Tabla | Dependencia |
| --- | --- |
| `country` | `code → name, iso2, iso3, iso_numeric, latitude, longitude` |
| `period` | `(year, month) → (ningún atributo adicional)` |
| `nandina` | `code → description, chapter_code, section_code` |
| `nandina_chapter` | `code → description` |
| `customs_office` | `(scope, code) → name, department_code` |
| `department` | `code → name` |
| `export_record` | `id → year, month, country_code, nandina_code, …, fob_value_usd` |
| `import_record` | `id → year, month, country_code, nandina_code, …, cif_value_usd` |

## Decisiones que preservan la 3FN

### Claves naturales en dimensiones estables

`country`, `nandina`, `department`, `cuci`, `gce`, `ciiu` y `cuode` usan el código oficial como clave primaria. Es estable entre archivos y evita duplicados cuando distintas gestiones traen la misma entidad con descripciones ligeramente distintas.

### Claves subrogadas en catálogos con ámbito

`customs_office`, `transport_mode` y `route` tienen códigos que solo son únicos dentro de un flujo (`EXPORT` o `IMPORT`). Se usa `id` subrogado y una restricción `(scope, code)`. Así se evita que una aduana de exportación colisione con una de importación que comparte código.

### Hechos separados por flujo

Exportaciones e importaciones no comparten tabla de hechos porque:

- Sus métricas difieren: FOB y pesos finos en exportaciones; CIF, FOB, valores en bolivianos y derechos en importaciones.
- Sus dimensiones de clasificación difieren: exportaciones usan actividad, categoría y flujo aduanero; importaciones usan CUODE.
- Una tabla única obligaría a columnas nullable específicas de cada flujo, acercándose a una violación de 1FN por mezcla de conceptos.

Las dimensiones que sí son comunes se comparten, evitando duplicar países, productos o períodos.

### Sin redundancia de descripciones

Las descripciones se guardan una sola vez en su dimensión. Los hechos solo contienen claves foráneas y métricas. Esto reduce el tamaño de las tablas de hechos —más de siete millones de filas— y evita anomalías de actualización cuando el INE corrige una descripción.

### Vistas materializadas como capa de consumo

`mv_flow_year` no forma parte del modelo normalizado: es una vista materializada de apoyo para la portada y la selección del año. Se puede reconstruir en cualquier momento y no introduce redundancia en las tablas base.

## Verificación

La inspección del esquema en `/modelo` resume:

- 6 dimensiones compartidas.
- 10 clasificaciones de producto.
- 2 tablas de hechos.
- 1 tabla de control de carga.
- 30+ relaciones con integridad referencial.
- 3FN declarada y verificada.
