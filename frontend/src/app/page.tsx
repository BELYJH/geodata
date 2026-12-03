import { ArrowDown } from "lucide-react";
import { getOverview } from "@/lib/api";
import { SourceSelector } from "@/components/landing/source-selector";
import { TransportCarousel } from "@/components/landing/transport-carousel";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const overview = await getOverview();

  return (
    <div>
      <section className="relative">
        <TransportCarousel
          overlay={
            <>
              <h1 className="display-title text-[40px] leading-[1.02] text-white sm:text-[54px] lg:text-[62px]">
                Bienvenido a
                <br />
                <span className="text-teal-200">GEODATA</span>
              </h1>
              <p className="mt-5 max-w-[430px] text-[14px] leading-relaxed text-white/75 sm:text-[15px]">
                Exportaciones e importaciones de Bolivia, organizadas para leer mercados, productos y
                territorios sin ruido.
              </p>
              <div className="mt-8">
                <a href="#fuentes" className="btn-light">
                  Elige una fuente
                  <ArrowDown className="h-4 w-4" />
                </a>
              </div>
            </>
          }
        />
      </section>

      <section id="fuentes" className="container-page mt-14 scroll-mt-24 sm:mt-16">
        <div className="flex flex-col gap-4 border-t border-line pt-8 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Fuentes de datos</p>
            <h2 className="display-title mt-2 text-[30px] leading-tight sm:text-[38px]">
              Elige el tipo de Fuente
            </h2>
          </div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-400">
            Último año completo · {overview.export.latestYear}
          </p>
        </div>

        <div className="mt-7">
          <SourceSelector />
        </div>
      </section>
    </div>
  );
}
