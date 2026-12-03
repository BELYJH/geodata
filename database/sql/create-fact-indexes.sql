-- Reconstrucción de índices de las tablas de hechos.
-- Se ejecutan con CONCURRENTLY para no bloquear la lectura mientras se crean.
-- Los nombres coinciden con los declarados en prisma/schema.prisma.

CREATE INDEX CONCURRENTLY IF NOT EXISTS export_record_year_month_idx
  ON export_record (year, month);
CREATE INDEX CONCURRENTLY IF NOT EXISTS export_record_year_country_code_idx
  ON export_record (year, country_code);
CREATE INDEX CONCURRENTLY IF NOT EXISTS export_record_year_nandina_code_idx
  ON export_record (year, nandina_code);
CREATE INDEX CONCURRENTLY IF NOT EXISTS export_record_country_code_idx
  ON export_record (country_code);
CREATE INDEX CONCURRENTLY IF NOT EXISTS export_record_nandina_code_idx
  ON export_record (nandina_code);
CREATE INDEX CONCURRENTLY IF NOT EXISTS export_record_department_code_idx
  ON export_record (department_code);
CREATE INDEX CONCURRENTLY IF NOT EXISTS export_record_customs_office_id_idx
  ON export_record (customs_office_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS export_record_source_batch_id_idx
  ON export_record (source_batch_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS export_record_flow_code_idx
  ON export_record (flow_code);

CREATE INDEX CONCURRENTLY IF NOT EXISTS import_record_year_month_idx
  ON import_record (year, month);
CREATE INDEX CONCURRENTLY IF NOT EXISTS import_record_year_country_code_idx
  ON import_record (year, country_code);
CREATE INDEX CONCURRENTLY IF NOT EXISTS import_record_year_nandina_code_idx
  ON import_record (year, nandina_code);
CREATE INDEX CONCURRENTLY IF NOT EXISTS import_record_country_code_idx
  ON import_record (country_code);
CREATE INDEX CONCURRENTLY IF NOT EXISTS import_record_nandina_code_idx
  ON import_record (nandina_code);
CREATE INDEX CONCURRENTLY IF NOT EXISTS import_record_department_code_idx
  ON import_record (department_code);
CREATE INDEX CONCURRENTLY IF NOT EXISTS import_record_customs_office_id_idx
  ON import_record (customs_office_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS import_record_source_batch_id_idx
  ON import_record (source_batch_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS import_record_cuode_code_idx
  ON import_record (cuode_code);

ANALYZE export_record;
ANALYZE import_record;
