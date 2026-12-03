import { GeodataLogo } from "@/components/ui/brand";
import { Copyright } from "@/components/ui/copyright";
import { FooterFlow } from "@/components/layout/footer-flow";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line bg-white/40">
      <div className="container-page grid gap-10 py-10 md:grid-cols-[1.2fr_0.8fr_1.2fr]">
        <div>
          <GeodataLogo className="h-5 w-auto" />
          <p className="mt-3 max-w-sm text-[12px] leading-relaxed text-ink-500">
            Lectura analítica del comercio exterior boliviano a partir de los microdatos anuales del
            Instituto Nacional de Estadística.
          </p>
        </div>
        <div>
          <p className="eyebrow">Fuente</p>
          <p className="mt-3 text-[12px] leading-relaxed text-ink-600">
            Instituto Nacional de Estadística (INE)
            <br />
            Comercio exterior · 1992–2026
          </p>
        </div>
        <div>
          <p className="eyebrow">Flujos comerciales</p>
          <div className="mt-3">
            <FooterFlow />
          </div>
        </div>
      </div>
      <div className="border-t border-line/70">
        <div className="container-page py-4 text-center text-[10px] font-medium uppercase tracking-[0.12em] text-ink-400">
          <Copyright />
        </div>
      </div>
    </footer>
  );
}
