// Regenerate the offline comparison data from NASA/JPL Horizons.
// Observer table quantity 31, Earth's center, apparent ecliptic of date.
import { mkdir, writeFile } from "node:fs/promises";

const url = "https://ssd.jpl.nasa.gov/api/horizons.api";
const center = "500@399";
const targets = { 太阳: 10, 太阴: 301, 水星: 199, 金星: 299, 火星: 499, 木星: 599, 土星: 699 };
const sampleStart = Date.UTC(1900, 0, 1, 12);
const dates = new Set(Array.from({ length: 98 }, (_, i) =>
  new Date(sampleStart + i * 751 * 86400000).toISOString().slice(0, 16)
));
for (const date of [
  "1950-01-01T12:00", "1995-08-15T12:00", "2000-01-01T12:00",
  "2024-05-25T18:28", "2024-05-25T18:29", "2024-05-25T18:30",
  "2024-05-25T23:00", "2024-05-25T23:16", "2024-05-25T23:30",
  "2024-05-26T00:00", "2024-05-26T04:00", "2024-05-26T12:00",
  "2026-11-29T12:00", "2050-01-01T12:00", "2100-01-01T12:00",
]) dates.add(date);
const times = [...dates].sort();
const fixtures = { url, center, quantity: 31, timeType: "UT", times, bodies: {} };

async function getPositions(name, id, dates) {
  const params = new URLSearchParams({
    format: "json", COMMAND: `'${id}'`, CENTER: `'${center}'`,
    EPHEM_TYPE: "OBSERVER", QUANTITIES: "'31'", TIME_TYPE: "UT",
    TLIST_TYPE: "CAL", TLIST: dates.map((s) => `'${s.replace("T", " ")}'`).join(" "),
    CSV_FORMAT: "YES", OBJ_DATA: "NO", EXTRA_PREC: "YES",
  });
  const response = await fetch(`${url}?${params}`, { signal: AbortSignal.timeout(35000) });
  if (!response.ok) throw new Error(`${name} Horizons HTTP ${response.status}`);
  const { result, error } = await response.json();
  const rows = result?.split("$$SOE")[1]?.split("$$EOE")[0]?.trim().split(/\r?\n/);
  if (rows?.length !== dates.length) throw new Error(`${name} Horizons: ${error ?? result?.slice(-500)}`);
  const positions = rows.map((row, i) => {
    const [time, , , longitude, latitude] = row.split(",");
    const iso = new Date(Date.parse(time.trim() + " UTC")).toISOString().slice(0, 16);
    if (iso !== dates[i] || !longitude?.trim() || !latitude?.trim()) {
      throw new Error(`${name} Horizons row mismatch at ${dates[i]}: ${row}`);
    }
    const pair = [Number(longitude), Number(latitude)];
    if (!pair.every(Number.isFinite)) throw new Error(`${name} Horizons: invalid coordinate: ${row}`);
    return pair;
  });
  const kernel = result.match(/^Target body name:.*\{source:\s*([^}]+)\}/m)?.[1].trim();
  return { kernel, positions };
}

for (const [name, id] of Object.entries(targets)) {
  const positions = [];
  let kernel;
  for (let i = 0; i < times.length; i += 16) {
    const batch = await getPositions(name, id, times.slice(i, i + 16));
    if (kernel && batch.kernel !== kernel) throw new Error(`${name} Horizons returned different kernels`);
    kernel = batch.kernel;
    positions.push(...batch.positions);
  }
  fixtures.bodies[name] = { id, kernel, positions };
  console.log(`${name} ${kernel ?? ""} ${positions.length} records`);
}

const bodyLines = Object.entries(fixtures.bodies).map(([name, { id, kernel, positions }]) =>
  `    ${JSON.stringify(name)}: { "id": ${id}, "kernel": ${JSON.stringify(kernel ?? null)}, "positions": [\n` +
  positions.map((pair) => "      " + JSON.stringify(pair)).join(",\n") + "\n    ] }"
);
const { bodies, ...header } = fixtures;
const json = JSON.stringify(header, null, 2).slice(0, -2) + ",\n  \"bodies\": {\n" + bodyLines.join(",\n") + "\n  }\n}\n";
const output = new URL("../test/fixtures/", import.meta.url);
await mkdir(output, { recursive: true });
await writeFile(new URL("horizons.json", output), json);
