import Link from "next/link";

export function GeodataLogo({ className = "h-6 w-auto" }: { className?: string }) {
  return (
    <img
      src="/logos/geodata.svg"
      alt="GEODATA"
      width={2148}
      height={282}
      draggable={false}
      className={`${className} select-none`}
    />
  );
}

export function Brand() {
  return (
    <Link href="/" className="group flex items-center" aria-label="GEODATA · Inicio">
      <GeodataLogo className="h-[21px] w-auto" />
    </Link>
  );
}
