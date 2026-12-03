/**
 * Normalización geográfica de países.
 *
 * Los microdatos del INE identifican países con códigos y nombres propios.
 * Este script resuelve el código ISO (alfa-2, alfa-3 y numérico) y calcula un
 * centroide a partir de world-atlas para dibujar los flujos en el mapa.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";
import { geoCentroid } from "d3-geo";
import { feature } from "topojson-client";
import * as countries from "i18n-iso-countries";
import esLocale from "i18n-iso-countries/langs/es.json";
import enLocale from "i18n-iso-countries/langs/en.json";
import "../src/env";

countries.registerLocale(esLocale as never);
countries.registerLocale(enLocale as never);

const norm = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Nombres del INE que no coinciden con la nomenclatura ISO en español. */
const ALIASES: Record<string, string> = {
  "BRASIL": "BR",
  "BELGICA LUXEMBURGO": "BE",
  "CEILAN": "LK",
  "COSTA DEL MARFIL": "CI",
  "ANTILLAS HOLANDESAS": "CW",
  "COREA NORTE REPUBLICA POPULAR DEMOCRATICA DE": "KP",
  "COREA SUR REPUBLICA DE": "KR",
  "IRAN REPUBLICA ISLAMICA DEL": "IR",
  "RUSIA FEDERACION DE": "RU",
  "LAOS REPUBLICA POPULAR DEMOCRATICA DE": "LA",
  "SIRIA REPUBLICA ARABE DE": "SY",
  "TANZANIA REPUBLICA UNIDA DE": "TZ",
  "CAMERUN REPUBLICA UNIDA DEL": "CM",
  "CONGO REPUBLICA DEL": "CG",
  "SUDAFRICA REPUBLICA DE": "ZA",
  "IRLANDA EIRE": "IE",
  "SANTA SEDE": "VA",
  "TERRITORIO PALESTINO OCUPADO": "PS",
  "TIMOR LESTE TIMOR DEL ESTE": "TL",
  "VIET NAM": "VN",
  "MOLDAVIA": "MD",
  "MACEDONIA": "MK",
  "SWASILANDIA": "SZ",
  "CABO VERDE": "CV",
  "BRUNEI DARUSSALAM": "BN",
  "MYANMAR": "MM",
  "GUINEA BISSAU": "GW",
  "SANTO TOME Y PRINCIPE": "ST",
  "SERBIA Y MONTENEGRO": "RS",
  "FALKLAND ISLAS MALVINAS": "FK",
  "CAIMAN ISLAS": "KY",
  "COCOS KEELING ISLAS": "CC",
  "COOK ISLAS": "CK",
  "FEROE ISLAS": "FO",
  "ALAND ISLAS": "AX",
  "SVALBARD Y JAN MAYEN ISLAS": "SJ",
  "VIRGENES ISLAS ESTADOS UNIDOS": "VI",
  "VIRGENES ISLAS REINO UNIDO": "VG",
  "MARIANAS DEL NORTE ISLAS": "MP",
  "MICRONESIA ESTADOS FEDERADOS DE": "FM",
  "TURCAS Y CAICOS ISLAS": "TC",
  "GEORGIA DEL SUR Y SANDWICH DEL SUR ISLAS": "GS",
  "TERRITORIO BRITANICO DEL OCEANO INDICO": "IO",
  "TERRITORIO ANTARTICO BRITANICO": "AQ",
  "PACIFICO ISLAS MENORES DEL ESTADOS UNIDOS": "UM",
  "JOHNSTON ISLA": "UM",
  "MIDWAY ISLAS": "UM",
  "NAVIDAD CHRISTMAS ISLA": "CX",
  "NORFOLK ISLA": "NF",
  "NIUE ISLA": "NU",
  "PITCAIRN ISLA": "PN",
  "MONTSERRAT ISLA": "MS",
  "SAN BARTOLOME": "BL",
  "SAN PEDRO Y MIQUELON": "PM",
  "SANTA ELENA": "SH",
  "WALLIS Y FUTUNA ISLAS": "WF",
  "ZONA CANAL DE PANAMA": "",
  "ZONA FRANCA DE BOLIVIA": "",
  "IRAK": "IQ",
  "KAZAJSTAN": "KZ",
  "NUEVA ZELANDIA": "NZ",
  "SURINAM": "SR",
  "TADJIKISTAN": "TJ",
  "TUNICIA": "TN",
  "CURAZAO": "CW",
  "FRANCIA METROPOLITANA": "FR",
  "REPUBLICA DEMOCRATICA DEL CONGO": "CD",
  "SAN CRISTOBAL Y NIEVES": "KN",
  "SALOMON ISLAS": "SB",
  "MARSHALL ISLAS": "MH",
  "PALAU ISLAS": "PW",
  "CANTON Y ENDERBURRY ISLAS": "KI",
  "BOUVET ISLA": "BV",
  "HEARD Y MC DONALD ISLAS": "HM",
  "CANAL ISLAS NORMANDAS": "GG",
  "ANTARTIDA TERRITORIO ANTARTICO BRITANICO": "AQ",
};

/** Centroides visuales para países extensos o con territorios dispersos. */
const ANCHORS: Record<string, [number, number]> = {
  "840": [-98.5, 39.8],
  "643": [96, 61],
  "156": [104, 35],
  "076": [-51, -10],
  "032": [-64, -34],
  "604": [-75, -10],
  "152": [-71, -35],
  "392": [138, 37],
  "276": [10.4, 51.2],
  "826": [-2.5, 54],
  "724": [-3.7, 40.4],
  "380": [12.5, 42.8],
  "250": [2.2, 46.6],
  "124": [-106, 56],
  "484": [-102, 23],
  "170": [-73, 4],
  "862": [-66, 7],
  "218": [-78, -1.5],
  "858": [-56, -33],
  "600": [-58, -23],
  "036": [134, -25],
  "356": [79, 22],
  "410": [127.8, 36.5],
  "408": [127, 40],
  "792": [35, 39],
  "818": [30, 26],
  "710": [24, -29],
  "566": [8, 9],
  "682": [45, 24],
  "784": [54, 24],
  "364": [53, 32],
  "368": [44, 33],
  "586": [69, 30],
  "050": [90, 24],
  "360": [117, -2],
  "458": [102, 4],
  "764": [101, 15],
  "704": [106, 16],
  "608": [122, 12],
  "702": [103.8, 1.35],
  "344": [114.1, 22.3],
  "446": [113.5, 22.2],
  "158": [121, 23.7],
  "554": [172, -41],
  "620": [-8, 39.5],
  "528": [5.5, 52.2],
  "056": [4.5, 50.5],
  "756": [8.2, 46.8],
  "040": [14.5, 47.5],
  "752": [15, 62],
  "578": [9, 61],
  "208": [10, 56],
  "246": [26, 64],
  "616": [19, 52],
  "203": [15.5, 49.8],
  "348": [19.5, 47],
  "642": [25, 45.9],
  "100": [25, 42.7],
  "300": [22, 39],
  "372": [-8, 53],
  "352": [-19, 65],
  "376": [35, 31.5],
  "400": [36.5, 31],
  "422": [35.8, 33.9],
  "760": [38, 35],
  "634": [51.2, 25.3],
  "414": [47.5, 29.3],
  "512": [56, 21],
  "048": [50.5, 26],
  "887": [48, 15.5],
  "729": [30, 15],
  "231": [39, 9],
  "404": [37.5, 0],
  "834": [35, -6],
  "800": [32.5, 1.5],
  "288": [-1, 7.5],
  "384": [-5.5, 7.5],
  "686": [-14.5, 14.5],
  "504": [-7, 32],
  "012": [2.6, 28],
  "788": [9.5, 34],
  "434": [17, 27],
  "024": [17.5, -12.5],
  "508": [35, -18],
  "894": [28, -13],
  "716": [30, -19],
  "072": [24, -22],
  "516": [17, -22],
  "450": [47, -19],
  "480": [57.5, -20.3],
  "690": [55.5, -4.6],
  "068": [-64.7, -16.5],
  "320": [-90.5, 15.5],
  "340": [-86.5, 14.8],
  "222": [-88.9, 13.8],
  "558": [-85, 12.9],
  "188": [-84, 10],
  "591": [-80, 8.5],
  "192": [-79, 22],
  "214": [-70, 19],
  "332": [-72.3, 19],
  "388": [-77.3, 18.1],
  "780": [-61.3, 10.4],
  "044": [-76, 24.5],
  "084": [-88.5, 17.2],
  "328": [-58.9, 4.9],
  "740": [-56, 4],
  "254": [-53, 4],
  "630": [-66.5, 18.2],
  "533": [-70, 12.5],
  "531": [-69, 12.2],
  "060": [-64.8, 32.3],
  "136": [-81.3, 19.3],
  "092": [-64.6, 18.4],
  "850": [-64.8, 18.3],
  "660": [-63.1, 18.2],
  "500": [-62.2, 16.7],
  "652": [-62.8, 17.9],
  "666": [-56.3, 46.9],
  "304": [-42, 72],
  "234": [6.9, 62],
  "292": [-5.3, 36.1],
  "831": [-2.6, 49.4],
  "832": [-2.1, 49.2],
  "833": [-4.5, 54.2],
  "316": [144.8, 13.4],
  "580": [145.7, 15.2],
  "016": [-170.7, -14.3],
  "258": [-149.4, -17.7],
  "540": [165.6, -21.3],
  "876": [-176.2, -13.3],
  "776": [-175.2, -21.2],
  "798": [179.2, -8.5],
  "882": [-172.1, -13.8],
  "296": [173, 1.4],
  "584": [171.2, 7.1],
  "583": [158.2, 6.9],
  "585": [134.6, 7.5],
  "520": [166.9, -0.5],
  "570": [-169.9, -19.1],
  "336": [12.4, 41.9],
  "674": [12.5, 43.9],
  "492": [7.4, 43.7],
  "438": [9.5, 47.2],
  "248": [20, 60.2],
  "744": [16, 78],
};

function buildNameIndex(): Map<string, string> {
  const index = new Map<string, string>();
  for (const alpha2 of Object.keys(countries.getAlpha2Codes())) {
    for (const lang of ["es", "en"]) {
      const name = countries.getName(alpha2, lang as never);
      if (name) index.set(norm(name), alpha2);
    }
  }
  return index;
}

function buildCentroids(): Map<string, [number, number]> {
  const file = path.join(process.cwd(), "node_modules", "world-atlas", "countries-110m.json");
  const topology = JSON.parse(readFileSync(file, "utf8")) as {
    objects: { countries: unknown };
  };
  const collection = feature(topology as never, topology.objects.countries as never) as unknown as {
    features: Array<{ id?: string | number }>;
  };
  const centroids = new Map<string, [number, number]>();
  for (const item of collection.features) {
    if (item.id === undefined) continue;
    const numeric = String(item.id).padStart(3, "0");
    const [lon, lat] = geoCentroid(item as never);
    if (Number.isFinite(lon) && Number.isFinite(lat)) centroids.set(numeric, [lon, lat]);
  }
  return centroids;
}

async function main() {
  const nameIndex = buildNameIndex();
  const centroids = buildCentroids();

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    const result = await client.query<{ code: string; name: string }>(
      "SELECT code, name FROM country ORDER BY name",
    );

    let resolved = 0;
    const unresolved: string[] = [];

    for (const row of result.rows) {
      const key = norm(row.name);
      const alpha2 = ALIASES[key] ?? nameIndex.get(key) ?? "";

      if (!alpha2) {
        unresolved.push(row.name);
        continue;
      }

      const numeric = String(countries.alpha2ToNumeric(alpha2) ?? "").padStart(3, "0");
      const coords = ANCHORS[numeric] ?? centroids.get(numeric) ?? null;

      await client.query(
        `UPDATE country
           SET iso2 = $2,
               iso3 = $3,
               iso_numeric = $4,
               latitude = $5,
               longitude = $6
         WHERE code = $1`,
        [
          row.code,
          alpha2,
          countries.alpha2ToAlpha3(alpha2) ?? null,
          numeric && numeric !== "000" ? numeric : null,
          coords?.[1] ?? null,
          coords?.[0] ?? null,
        ],
      );
      resolved += 1;
    }

    const summary = await client.query<{ total: string; located: string }>(
      `SELECT count(*) AS total,
              count(*) FILTER (WHERE latitude IS NOT NULL) AS located
       FROM country`,
    );

    console.log(
      `Países: ${summary.rows[0]?.located}/${summary.rows[0]?.total} con coordenadas · ${resolved} resueltos.`,
    );
    if (unresolved.length) {
      console.log(`Sin código ISO (${unresolved.length}): ${unresolved.join(", ")}`);
    }
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
