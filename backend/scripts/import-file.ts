import path from "node:path";
import { runImportFromFile } from "../src/etl/load";
import { prisma } from "../src/db/prisma";
import "../src/env";

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error("Uso: npm run import:file -- \"ruta/al/archivo.xlsx\"");
    process.exit(1);
  }
  const absolute = path.resolve(filePath);
  console.log(`Importando ${absolute}`);
  const id = await runImportFromFile(absolute);
  const batch = await prisma.importBatch.findUnique({ where: { id } });
  console.log(batch);
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
