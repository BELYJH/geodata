import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Boxes,
  Database,
  Fingerprint,
  Gauge,
  GitBranch,
  Layers3,
  Link2,
  ShieldCheck,
} from "lucide-react";
import { ErDiagram, ErLegendNote } from "@/components/model/er-diagram";
import { getModelStats } from "@/lib/api";
import { formatNumber } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Modelo de datos · GEODATA",
  description: "Modelo relacional normalizado en 3FN para microdatos de comercio exterior del INE.",
};

export default async function ModeloPage() {
  const stats = await getModelStats();
  const totalFacts = stats.exports + stats.imports;

  return (
    <div className="pb-14">
      <section className="border-b border-line bg-[linear-gradient(180deg,#f2f5ee_0%,rgba(246,243,234,0)_100%)]">
        <div className="container-page pt-8 sm:pt-10">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-ink-400">
            <Link href="/" className="transition hover:text-ink-800">
              Fuentes
            </Link>
            <span className="text-ink-200">/</span>
            <span className="text-ink-700">Modelo de datos</span>
          </div>

          <div className="mt-4 grid items-end gap-7 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <p className="eyebrow">Arquitectura de datos</p>
              <h1 className="display-title mt-2 text-[38px] leading-[1.03] sm:text-[48px]">
                Un modelo en tercera forma normal
              </h1>
              <p className="mt-3 max-w-2xl text-[12.5px] leading-relaxed text-ink-500">
                Dos tablas de hechos comparten dimensiones por clave natural. Los catálogos descriptivos
                viven en tablas propias y las entidades con ámbito de flujo usan identificadores
                subrogados.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
              <Stat icon={Boxes} label="Registros de hechos" value={formatNumber(totalFacts)} />
              <Stat icon={Database} label="Tablas" value="22" />
              <Stat icon={GitBranch} label="Relaciones 1:N" value="30+" />
              <Stat icon={ShieldCheck} label="Forma normal" value="3FN" />
            </div>
          </div>
        </div>
      </section>

      <section className="container-page pt-6">
        <div className="surface p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 px-1 pb-4">
            <div>
              <h2 className="text-[16px] font-extrabold tracking-[-0.02em] text-ink-950">
                Diagrama entidad-relación
              </h2>
              <p className="mt-1 text-[11px] text-ink-500">
                Hechos al centro; dimensiones compartidas, de producto y de ámbito alrededor.
              </p>
            </div>
            <ErLegendNote />
          </div>
          <div className="rounded-2xl border border-line/80 bg-[#faf8f1] p-1">
            <ErDiagram />
          </div>
        </div>
      </section>

      <section className="container-page mt-4 grid gap-4 lg:grid-cols-3">
        <NormalCard
          index="01"
          title="Primera forma normal"
          text="Cada celda almacena un valor atómico. Una fila del hecho representa una sola operación de comercio, no listas ni grupos repetidos."
          checks={["Sin columnas multivaluadas", "Periodo separado en año y mes", "Códigos y descripciones atómicos"]}
        />
        <NormalCard
          index="02"
          title="Segunda forma normal"
          text="Todos los atributos no clave dependen de la clave completa del hecho. Las dimensiones se identifican por su propio código, no por fragmentos de la operación."
          checks={["Clave natural por catálogo", "Sin dependencias parciales", "Hechos referencian dimensiones"]}
        />
        <NormalCard
          index="03"
          title="Tercera forma normal"
          text="Ningún atributo depende de otro atributo no clave. Los nombres y descripciones se guardan una sola vez en su dimensión y no se replican en los hechos."
          checks={["Sin dependencias transitivas", "Descripciones centralizadas", "Aduana con ámbito de flujo"]}
        />
      </section>

      <section className="container-page mt-4 grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
        <div className="surface p-6">
          <h2 className="text-[16px] font-extrabold tracking-[-0.02em] text-ink-950">Decisiones de diseño</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Decision
              icon={Layers3}
              title="Grano del hecho"
              text="Una fila por operación anual: periodo, aduana, país, partida NANDINA y demás clasificaciones. Se conservan pesos y valores tal como los publica el INE."
            />
            <Decision
              icon={Fingerprint}
              title="Claves naturales y subrogadas"
              text="Los catálogos de códigos usan su código como PK. Aduana, medio, vía, zona, bloque y lote usan id subrogado porque su código se repite entre flujos."
            />
            <Decision
              icon={Link2}
              title="Integridad referencial"
              text="Todas las relaciones se declaran como FK en PostgreSQL. La carga hace upsert de dimensiones antes de insertar hechos, dentro de una sola transacción."
            />
            <Decision
              icon={Gauge}
              title="Rendimiento analítico"
              text="Índices compuestos por año y dimensión, staging temporal con COPY y vista materializada mv_flow_year para la portada."
            />
          </div>
        </div>

        <div className="surface flex flex-col p-6">
          <h2 className="text-[16px] font-extrabold tracking-[-0.02em] text-ink-950">Inventario</h2>
          <div className="mt-4 flex flex-col gap-3">
            <InventoryRow color="green" title="Compartidas" count="6" names="data_source · period · country · department · geoeconomic_zone · trade_bloc" />
            <InventoryRow color="gold" title="Producto" count="7" names="nandina · nandina_chapter · nandina_section · cuci · gce · ciiu · cuode" />
            <InventoryRow color="slate" title="Ámbito y clasificación" count="6" names="customs_office · transport_mode · route · customs_flow · economic_activity · trade_category" />
            <InventoryRow color="ink" title="Hechos" count="2" names="export_record · import_record" />
            <InventoryRow color="clay" title="Control de carga" count="1" names="import_batch" />
          </div>
          <div className="mt-auto flex items-center justify-between border-t border-line pt-4 text-[10px] font-medium text-ink-400">
            <span>{formatNumber(stats.products)} partidas NANDINA</span>
            <Link href="/importar" className="inline-flex items-center gap-1 font-bold text-ink-700 hover:text-ink-950">
              Ver ingesta <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </section>

      <section className="container-page mt-4">
        <div className="surface overflow-hidden">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-line px-6 py-4">
            <div>
              <h2 className="text-[16px] font-extrabold tracking-[-0.02em] text-ink-950">Relaciones principales</h2>
              <p className="mt-1 text-[11px] text-ink-500">Cardinalidad y regla de integridad</p>
            </div>
            <span className="chip border-line bg-paper text-ink-500">PostgreSQL · Prisma</span>
          </div>
          <div className="overflow-x-auto">
            <table className="data-table min-w-[720px]">
              <thead>
                <tr>
                  <th>Origen</th>
                  <th>Destino</th>
                  <th>Cardinalidad</th>
                  <th>Regla</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["export_record.nandina_code", "nandina.code", "N : 1", "Producto obligatorio"],
                  ["import_record.country_code", "country.code", "N : 1", "País obligatorio"],
                  ["export_record.customs_office_id", "customs_office.id", "N : 1", "Aduana de exportación"],
                  ["import_record.customs_office_id", "customs_office.id", "N : 1", "Aduana de importación"],
                  ["*.year, month", "period.year, month", "N : 1", "Periodo válido"],
                  ["nandina.chapter_code", "nandina_chapter.code", "N : 1", "Jerarquía arancelaria"],
                  ["export_record.source_batch_id", "import_batch.id", "N : 1", "Trazabilidad de carga"],
                ].map(([origin, target, card, rule]) => (
                  <tr key={origin + target}>
                    <td className="font-mono text-[11px] font-medium text-teal-700">{origin}</td>
                    <td className="font-mono text-[11px] font-medium text-amber-700">{target}</td>
                    <td>
                      <span className="chip border-line bg-paper text-ink-500">{card}</span>
                    </td>
                    <td className="text-[11px] text-ink-500">{rule}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-card px-3 py-2.5 shadow-sm">
      <div className="flex items-center gap-1.5 text-ink-400">
        <Icon className="h-3 w-3" />
        <span className="text-[8.5px] font-bold uppercase tracking-[0.12em]">{label}</span>
      </div>
      <p className="numeric mt-1 text-[18px] font-semibold leading-none text-ink-950">{value}</p>
    </div>
  );
}

function NormalCard({
  index,
  title,
  text,
  checks,
}: {
  index: string;
  title: string;
  text: string;
  checks: string[];
}) {
  return (
    <div className="surface p-5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] font-bold text-ink-300">{index}</span>
        <ShieldCheck className="h-4 w-4 text-teal-600" />
      </div>
      <h3 className="mt-3 text-[14px] font-extrabold tracking-[-0.01em] text-ink-950">{title}</h3>
      <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-500">{text}</p>
      <ul className="mt-3 flex flex-col gap-1.5 border-t border-line/80 pt-3">
        {checks.map((check) => (
          <li key={check} className="flex items-center gap-2 text-[10.5px] font-semibold text-ink-600">
            <span className="h-1 w-1 rounded-full bg-teal-500" />
            {check}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Decision({
  icon: Icon,
  title,
  text,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  text: string;
}) {
  return (
    <div className="flex gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-paper text-ink-600">
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div>
        <p className="text-[12px] font-extrabold text-ink-900">{title}</p>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-500">{text}</p>
      </div>
    </div>
  );
}

const INVENTORY_COLORS: Record<string, string> = {
  green: "bg-teal-500",
  gold: "bg-gold",
  slate: "bg-ink-400",
  ink: "bg-ink-950",
  clay: "bg-clay",
};

function InventoryRow({
  color,
  title,
  count,
  names,
}: {
  color: string;
  title: string;
  count: string;
  names: string;
}) {
  return (
    <div className="flex gap-3">
      <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${INVENTORY_COLORS[color]}`} />
      <div className="min-w-0">
        <p className="flex items-baseline gap-2 text-[11.5px] font-extrabold text-ink-900">
          {title}
          <span className="font-mono text-[9.5px] font-semibold text-ink-400">{count}</span>
        </p>
        <p className="mt-0.5 text-[10px] leading-relaxed text-ink-500">{names}</p>
      </div>
    </div>
  );
}
