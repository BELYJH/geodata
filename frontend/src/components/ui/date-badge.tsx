"use client";

import { useEffect, useState } from "react";

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

function formatDate(options: Intl.DateTimeFormatOptions): string {
  const parts = new Intl.DateTimeFormat("es-BO", options).formatToParts(new Date());
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${capitalize(get("weekday"))} ${get("day")} de ${get("month")} del ${get("year")}`;
}

export function DateBadge() {
  const [full, setFull] = useState("");
  const [short, setShort] = useState("");

  useEffect(() => {
    setFull(
      formatDate({ weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    );
    const parts = new Intl.DateTimeFormat("es-BO", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).formatToParts(new Date());
    const get = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((part) => part.type === type)?.value ?? "";
    setShort(
      `${capitalize(get("weekday"))} ${get("day")} ${get("month")} ${get("year")}`.replace(/,/g, ""),
    );
  }, []);

  if (!full) return <span aria-hidden="true" className="block h-4 w-40" />;

  return (
    <p className="text-right text-[11px] font-semibold leading-tight text-ink-500 sm:text-[12px]">
      <span className="hidden sm:inline">{full}</span>
      <span className="sm:hidden">{short}</span>
    </p>
  );
}
