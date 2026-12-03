import { cn } from "@/lib/cn";

type Group = "shared" | "product" | "scope" | "fact" | "control";

interface Field {
  name: string;
  tag?: "PK" | "FK" | "UQ";
  note?: string;
}

interface Entity {
  name: string;
  x: number;
  y: number;
  w: number;
  fields: Field[];
  group: Group;
  caption?: string;
  stub?: "top" | "bottom" | "left" | "right" | "none";
}

const WIDTH = 1080;
const HEIGHT = 1240;
const RING = { x: 320, y: 190, w: 400, h: 838 };

const f = (name: string, tag?: Field["tag"]): Field => ({ name, tag });

const entities: Entity[] = [
  // ── Fila superior: dimensiones compartidas y de ámbito ──
  {
    name: "data_source",
    x: 20,
    y: 40,
    w: 180,
    group: "shared",
    stub: "top",
    fields: [f("id", "PK"), f("code", "UQ"), f("name"), f("institution")],
  },
  {
    name: "period",
    x: 220,
    y: 40,
    w: 140,
    group: "shared",
    stub: "top",
    fields: [f("year", "PK"), f("month", "PK")],
  },
  {
    name: "customs_office",
    x: 380,
    y: 40,
    w: 200,
    group: "scope",
    stub: "top",
    fields: [
      f("id", "PK"),
      f("scope"),
      f("code", "UQ"),
      f("name"),
      f("department_code", "FK"),
    ],
  },
  {
    name: "transport_mode",
    x: 600,
    y: 40,
    w: 155,
    group: "scope",
    stub: "top",
    fields: [f("id", "PK"), f("scope"), f("code", "UQ"), f("name")],
  },
  {
    name: "route",
    x: 775,
    y: 40,
    w: 175,
    group: "scope",
    stub: "top",
    fields: [f("id", "PK"), f("scope"), f("code", "UQ"), f("name")],
  },

  // ── Columna izquierda: dimensiones de territorio ──
  {
    name: "country",
    x: 20,
    y: 226,
    w: 230,
    group: "shared",
    stub: "left",
    fields: [
      f("code", "PK"),
      f("name"),
      f("iso2 / iso3"),
      f("iso_numeric"),
      f("latitude / longitude"),
    ],
  },
  {
    name: "department",
    x: 20,
    y: 376,
    w: 230,
    group: "shared",
    stub: "left",
    fields: [f("code", "PK"), f("name")],
  },
  {
    name: "geoeconomic_zone",
    x: 20,
    y: 486,
    w: 230,
    group: "shared",
    stub: "left",
    fields: [f("id", "PK"), f("code"), f("name", "UQ")],
  },
  {
    name: "trade_bloc",
    x: 20,
    y: 596,
    w: 230,
    group: "shared",
    stub: "left",
    fields: [f("id", "PK"), f("name", "UQ")],
  },

  // ── Centro: hechos ──
  {
    name: "export_record",
    x: 370,
    y: 226,
    w: 300,
    group: "fact",
    stub: "none",
    caption: "grano: operación de exportación",
    fields: [
      f("id", "PK"),
      f("year, month", "FK"),
      f("flow_code", "FK"),
      f("source_id", "FK"),
      f("country_code", "FK"),
      f("customs_office_id", "FK"),
      f("zone_id", "FK"),
      f("bloc_id", "FK"),
      f("transport_mode_id", "FK"),
      f("route_id", "FK"),
      f("department_code", "FK"),
      f("nandina_code", "FK"),
      f("cuci / gce / ciiu"),
      f("activity_code · tnt_code", "FK"),
      f("gross / net / fine weight"),
      f("fob_value_usd"),
      f("source_batch_id", "FK"),
    ],
  },
  {
    name: "import_record",
    x: 370,
    y: 664,
    w: 300,
    group: "fact",
    stub: "none",
    caption: "grano: operación de importación",
    fields: [
      f("id", "PK"),
      f("year, month", "FK"),
      f("source_id", "FK"),
      f("country_code", "FK"),
      f("customs_office_id", "FK"),
      f("zone_id", "FK"),
      f("bloc_id", "FK"),
      f("transport_mode_id", "FK"),
      f("route_id", "FK"),
      f("department_code", "FK"),
      f("nandina_code", "FK"),
      f("cuode / cuci / gce / ciiu", "FK"),
      f("gross_weight_kg"),
      f("cif / fob usd"),
      f("cif / duties bob"),
      f("source_batch_id", "FK"),
    ],
  },

  // ── Columna derecha: clasificación de producto ──
  {
    name: "nandina",
    x: 770,
    y: 226,
    w: 250,
    group: "product",
    stub: "right",
    fields: [
      f("code", "PK"),
      f("description"),
      f("chapter_code", "FK"),
      f("section_code", "FK"),
    ],
  },
  {
    name: "nandina_chapter",
    x: 770,
    y: 376,
    w: 250,
    group: "product",
    stub: "right",
    fields: [f("code", "PK"), f("description")],
  },
  {
    name: "nandina_section",
    x: 770,
    y: 486,
    w: 250,
    group: "product",
    stub: "right",
    fields: [f("code", "PK"), f("description")],
  },
  {
    name: "cuci",
    x: 770,
    y: 596,
    w: 250,
    group: "product",
    stub: "right",
    fields: [f("code", "PK"), f("description")],
  },
  {
    name: "gce",
    x: 770,
    y: 696,
    w: 250,
    group: "product",
    stub: "right",
    fields: [f("code", "PK"), f("description")],
  },
  {
    name: "ciiu",
    x: 770,
    y: 796,
    w: 250,
    group: "product",
    stub: "right",
    fields: [f("code", "PK"), f("description")],
  },
  {
    name: "cuode",
    x: 770,
    y: 896,
    w: 250,
    group: "product",
    stub: "right",
    fields: [f("code", "PK"), f("description")],
  },

  // ── Fila inferior ──
  {
    name: "customs_flow",
    x: 20,
    y: 1084,
    w: 180,
    group: "scope",
    stub: "bottom",
    fields: [f("code", "PK"), f("name")],
  },
  {
    name: "economic_activity",
    x: 220,
    y: 1084,
    w: 210,
    group: "scope",
    stub: "bottom",
    fields: [f("code", "PK"), f("classification"), f("description")],
  },
  {
    name: "trade_category",
    x: 450,
    y: 1084,
    w: 190,
    group: "scope",
    stub: "bottom",
    fields: [f("code", "PK"), f("description"), f("group_name")],
  },
  {
    name: "import_batch",
    x: 660,
    y: 1084,
    w: 290,
    group: "control",
    stub: "none",
    fields: [
      f("id", "PK"),
      f("file_name · flow_type"),
      f("status · stage"),
      f("rows_total / imported / skipped"),
      f("source_id", "FK"),
    ],
  },
];

const GROUP_STYLE: Record<
  Group,
  { header: string; headerText: string; border: string; body: string; accent: string }
> = {
  shared: {
    header: "#e7f4ef",
    headerText: "#0c5a4d",
    border: "#b9d9cf",
    body: "#fffdf8",
    accent: "#148873",
  },
  product: {
    header: "#fbf3df",
    headerText: "#7e4517",
    border: "#e6d3a4",
    body: "#fffdf8",
    accent: "#d6a33b",
  },
  scope: {
    header: "#eef1ee",
    headerText: "#163843",
    border: "#cfd8d3",
    body: "#fffdf8",
    accent: "#5b7d85",
  },
  fact: {
    header: "#0e2730",
    headerText: "#fffdf8",
    border: "#0a1c22",
    body: "#fffdf8",
    accent: "#d6a33b",
  },
  control: {
    header: "#f3ede0",
    headerText: "#563318",
    border: "#ddd0b7",
    body: "#fffdf8",
    accent: "#a15a18",
  },
};

const entityHeight = (entity: Entity) => 34 + entity.fields.length * 16 + 12;

const connector = (entity: Entity): { d: string; cx: number; cy: number } => {
  const h = entityHeight(entity);
  const cy = entity.y + h / 2;
  switch (entity.stub) {
    case "left":
      return {
        d: `M ${entity.x + entity.w} ${cy} H ${RING.x}`,
        cx: RING.x,
        cy,
      };
    case "right":
      return {
        d: `M ${RING.x + RING.w} ${cy} H ${entity.x}`,
        cx: RING.x + RING.w,
        cy,
      };
    case "top":
      return {
        d: `M ${entity.x + entity.w / 2} ${entity.y + h} V ${RING.y}`,
        cx: entity.x + entity.w / 2,
        cy: RING.y,
      };
    case "bottom":
      return {
        d: `M ${entity.x + entity.w / 2} ${entity.y} V ${RING.y + RING.h}`,
        cx: entity.x + entity.w / 2,
        cy: RING.y + RING.h,
      };
    default:
      return { d: "", cx: 0, cy: 0 };
  }
};

function tagColor(tag?: Field["tag"]) {
  switch (tag) {
    case "PK":
      return "#a15a18";
    case "FK":
      return "#148873";
    case "UQ":
      return "#6b5aa8";
    default:
      return "transparent";
  }
}

export function ErDiagram() {
  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="block h-auto w-full min-w-[900px]"
        role="img"
        aria-label="Diagrama entidad-relación del modelo de comercio exterior"
      >
        <defs>
          <pattern id="er-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#0a1c22" strokeOpacity="0.032" strokeWidth="1" />
          </pattern>
          <marker id="er-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
            <path d="M0 0 L8 4 L0 8 z" fill="#9fb1b2" />
          </marker>
        </defs>

        <rect width={WIDTH} height={HEIGHT} fill="url(#er-grid)" />

        <rect
          x={RING.x}
          y={RING.y}
          width={RING.w}
          height={RING.h}
          rx={22}
          fill="#148873"
          fillOpacity="0.025"
          stroke="#9fb1b2"
          strokeWidth="1"
          strokeDasharray="5 6"
        />

        {entities.map((entity) => {
          const { d, cx, cy } = connector(entity);
          if (!d) return null;
          return (
            <g key={`link-${entity.name}`}>
              <path d={d} stroke="#9fb1b2" strokeWidth="1.1" fill="none" opacity="0.75" />
              <circle cx={cx} cy={cy} r="2.4" fill="#fffdf8" stroke="#8ba1a3" strokeWidth="1" />
            </g>
          );
        })}

        {/* enlaces de hechos con el anillo */}
        <g stroke="#9fb1b2" strokeWidth="1.1" opacity="0.75">
          <path d={`M ${RING.x} ${RING.y + 120} h 50`} />
          <path d={`M ${RING.x} ${RING.y + 300} h 50`} />
          <path d={`M ${RING.x} ${RING.y + 470} h 50`} />
          <path d={`M ${RING.x} ${RING.y + 650} h 50`} />
          <path d={`M ${RING.x + RING.w - 50} ${RING.y + 120} h 50`} />
          <path d={`M ${RING.x + RING.w - 50} ${RING.y + 300} h 50`} />
          <path d={`M ${RING.x + RING.w - 50} ${RING.y + 470} h 50`} />
          <path d={`M ${RING.x + RING.w - 50} ${RING.y + 650} h 50`} />
        </g>

        {/* import_batch hacia ambos hechos */}
        <g>
          <path
            d="M 660 1140 H 620 V 980 Q 620 960 600 960 H 520"
            stroke="#c0a97f"
            strokeWidth="1.2"
            strokeDasharray="4 4"
            fill="none"
            opacity="0.9"
          />
          <path
            d="M 660 1152 H 610 V 500 Q 610 480 590 480 H 520"
            stroke="#c0a97f"
            strokeWidth="1.2"
            strokeDasharray="4 4"
            fill="none"
            opacity="0.65"
          />
          <text x={628} y={1018} fontSize="8.5" fontWeight="700" fill="#a15a18" transform="rotate(-90 628 1018)">
            source_batch_id (0..N)
          </text>
        </g>

        {entities.map((entity) => {
          const h = entityHeight(entity);
          const style = GROUP_STYLE[entity.group];
          return (
            <g key={entity.name}>
              <rect
                x={entity.x}
                y={entity.y}
                width={entity.w}
                height={h}
                rx={11}
                fill={style.body}
                stroke={style.border}
                strokeWidth="1.1"
              />
              <path
                d={`M ${entity.x} ${entity.y + 34} H ${entity.x + entity.w}`}
                stroke={style.border}
                strokeWidth="1"
              />
              <rect
                x={entity.x}
                y={entity.y}
                width={entity.w}
                height={34}
                rx={11}
                fill={style.header}
              />
              <rect x={entity.x} y={entity.y + 20} width={entity.w} height={14} fill={style.header} />
              <circle cx={entity.x + 13} cy={entity.y + 17} r="3" fill={style.accent} />
              <text
                x={entity.x + 23}
                y={entity.y + 21}
                fontSize="10.5"
                fontWeight="800"
                fill={style.headerText}
                fontFamily="var(--font-plex-mono), monospace"
              >
                {entity.name}
              </text>

              {entity.fields.map((field, index) => {
                const y = entity.y + 34 + 12 + index * 16;
                return (
                  <g key={`${entity.name}-${field.name}`}>
                    <text
                      x={entity.x + 13}
                      y={y}
                      fontSize="8.7"
                      fill={field.tag === "PK" ? "#3b2a12" : "#3d6670"}
                      fontWeight={field.tag === "PK" ? "700" : "500"}
                      fontFamily="var(--font-plex-mono), monospace"
                    >
                      {field.name}
                    </text>
                    {field.tag && (
                      <text
                        x={entity.x + entity.w - 11}
                        y={y}
                        fontSize="7.5"
                        fontWeight="800"
                        textAnchor="end"
                        fill={tagColor(field.tag)}
                        opacity={field.tag === "UQ" ? 0.85 : 1}
                        fontFamily="var(--font-plex-mono), monospace"
                      >
                        {field.tag}
                      </text>
                    )}
                  </g>
                );
              })}

              {entity.caption && (
                <text
                  x={entity.x + 13}
                  y={entity.y + h - 6}
                  fontSize="7.5"
                  fontStyle="italic"
                  fill="#87a1a6"
                >
                  {entity.caption}
                </text>
              )}
            </g>
          );
        })}

        {/* leyenda */}
        <g transform="translate(20, 1010)">
          {[
            ["#148873", "Compartida"],
            ["#d6a33b", "Producto"],
            ["#5b7d85", "Ámbito / flujo"],
            ["#0e2730", "Hecho"],
          ].map(([color, label], index) => (
            <g key={label} transform={`translate(${index * 96}, 0)`}>
              <rect width="8" height="8" rx="2" fill={color} />
              <text x="13" y="7" fontSize="8" fontWeight="600" fill="#5b7d85">
                {label}
              </text>
            </g>
          ))}
        </g>

        <text
          x={RING.x + RING.w / 2}
          y={RING.y + RING.h - 12}
          fontSize="8.5"
          fontWeight="700"
          fill="#87a1a6"
          textAnchor="middle"
          letterSpacing="0.12em"
        >
          TODAS LAS RELACIONES DE HECHOS SON N:1
        </text>
      </svg>
    </div>
  );
}

export function ErLegendNote() {
  return (
    <div className={cn("flex flex-wrap gap-x-5 gap-y-1 text-[10px] font-medium text-ink-400")}>
      <span>
        <span className="font-mono font-bold text-amber-700">PK</span> clave primaria
      </span>
      <span>
        <span className="font-mono font-bold text-teal-700">FK</span> clave foránea
      </span>
      <span>
        <span className="font-mono font-bold text-[#6b5aa8]">UQ</span> restricción única
      </span>
    </div>
  );
}
