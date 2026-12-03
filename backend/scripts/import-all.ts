import fs from "node:fs";
import path from "node:path";
import { runImportFromFile } from "../src/etl/load";
import { prisma } from "../src/db/prisma";
import "../src/env";

const ROOT = path.resolve("BD DEL INE");
const EXPORT_DIR = path.join(ROOT, "EXPORTACIONES");
const IMPORT_DIR = path.join(ROOT, "IMPORTACIONES");

const SKIP = new Set([
  "Exportaciones 1993.xlsx", // archivo diccionario, sin microdatos
  "EXPORTACIONES 2020.xlsx", // resumen pivotado, no microdatos
  "IMPORTACIONES_2018.xlsx", // archivo vacío
]);

const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1];
const yearArg = process.argv.find((a) => a.startsWith("--year="))?.split("=")[1];
const limitArg = process.argv.find((a) => a.startsWith("--limit="))?.split("=")[1];

function filesFor(dir: string, prefix: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith(".xlsx"))
    .filter((f) => !f.toUpperCase().startsWith("DICCIONARIO"))
    .filter((f) => !SKIP.has(f))
    .filter((f) => !yearArg || f.includes(yearArg))
    .sort((a, b) => {
      const ya = Number(a.match(/(19|20)\d{2}/)?.[0] ?? 0);
      const yb = Number(b.match(/(19|20)\d{2}/)?.[0] ?? 0);
      return ya - yb || a.localeCompare(b);
    })
    .map((f) => path.join(dir, f));
}

async function main() {
  const groups: Array<{ flow: "EXPORT" | "IMPORT"; files: string[] }> = [];
  if (!onlyArg || onlyArg === "exports") groups.push({ flow: "EXPORT", files: filesFor(EXPORT_DIR, "E") });
  if (!onlyArg || onlyArg === "imports") groups.push({ flow: "IMPORT", files: filesFor(IMPORT_DIR, "I") });

  const limit = limitArg ? Number(limitArg) : Infinity;
  let processed = 0;
  const started = Date.now();

  for (const group of groups) {
    for (const file of group.files) {
      if (processed >= limit) break;
      const fileName = path.basename(file);

      const done = await prisma.importBatch.findFirst({
        where: { fileName, status: "COMPLETED" },
      });
      if (done) {
        console.log(`↷ Omitido (ya importado): ${fileName}`);
        continue;
      }

      console.log(`\n▶ ${group.flow} · ${fileName}`);
      const t0 = Date.now();
      try {
        const id = await runImportFromFile(file, { flowType: group.flow });
        const batch = await prisma.importBatch.findUnique({ where: { id } });
        console.log(
          `✓ ${fileName} · ${batch?.rowsImported.toLocaleString("es-BO")} filas · ${(
            (Date.now() - t0) / 1000
          ).toFixed(1)}s`,
        );
        processed++;
      } catch (error) {
        console.error(`✗ ${fileName}:`, error instanceof Error ? error.message : error);
        processed++;
      }
    }
  }

  console.log(`\nFinalizado en ${((Date.now() - started) / 60000).toFixed(1)} min.`);
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
