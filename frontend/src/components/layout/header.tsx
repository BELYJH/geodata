import { Brand } from "@/components/ui/brand";
import { DateBadge } from "@/components/ui/date-badge";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/85 backdrop-blur-xl">
      <div className="container-page">
        {/* Se alinea con el borde de la tarjeta del mapa */}
        <div className="flex h-[68px] items-center justify-between gap-4 sm:-mx-6 lg:-mx-8">
          <Brand />
          <DateBadge />
        </div>
      </div>
    </header>
  );
}
