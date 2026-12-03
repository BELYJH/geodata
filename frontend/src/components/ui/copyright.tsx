"use client";

import { useEffect, useState } from "react";

export function Copyright() {
  const [year, setYear] = useState<number | null>(null);

  useEffect(() => setYear(new Date().getFullYear()), []);

  if (!year) return <span aria-hidden="true" />;

  return (
    <span>
      © {year} GEODATA · LICI/IIESJOM — UAGRM
    </span>
  );
}
