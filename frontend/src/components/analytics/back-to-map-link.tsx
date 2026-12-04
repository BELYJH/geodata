"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

/**
 * “Volver al mapa”: navega sin saltar a la parte superior y, en cuanto la
 * vista del mapa termina de montar, aterriza en la tarjeta “Geografía del
 * flujo” (id="mapa"), que es el punto donde estaba el usuario.
 */
export function BackToMapLink({ href }: { href: string }) {
  const router = useRouter();

  const goToMap = () => {
    router.push(href, { scroll: false });
    let attempts = 0;
    const scrollWhenReady = () => {
      const target = document.getElementById("mapa");
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      // Espera a que Next pinte la vista del mapa (máx. ~1,5 s).
      if (attempts++ < 90) requestAnimationFrame(scrollWhenReady);
    };
    requestAnimationFrame(scrollWhenReady);
  };

  return (
    <a
      href={href}
      onClick={(event) => {
        event.preventDefault();
        goToMap();
      }}
      className="mb-4 inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-card px-3 text-[11px] font-bold text-ink-700 shadow-sm transition hover:border-ink-300 hover:bg-white hover:text-ink-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40"
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      Volver al mapa
    </a>
  );
}
