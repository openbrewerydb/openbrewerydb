import { globSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import Papa from "papaparse";
import { headers, papaParseOptions } from "./config.ts";
import { Brewery } from "./types.ts";

type GeocodioMatch = {
  formatted_address: string;
  location: { lat: number; lng: number };
  accuracy: number;
  accuracy_type: string;
};

const STREET_LEVEL_TYPES = new Set([
  "rooftop",
  "point",
  "range_interpolation",
  "nearest_rooftop_match",
  "intersection",
  "street_center",
]);

export function selectBreweries(
  breweries: Brewery[],
  { state, limit }: { state?: string; limit?: number } = {},
) {
  const selected = breweries.filter(
    (brewery) =>
      brewery.country === "United States" &&
      brewery.address_1 &&
      !["closed", "planning"].includes(brewery.brewery_type) &&
      (brewery.latitude == null || brewery.longitude == null) &&
      (!state || brewery.state_province.toLowerCase() === state.toLowerCase()),
  );
  return limit === undefined ? selected : selected.slice(0, limit);
}

export async function geocodeBreweries(breweries: Brewery[], apiKey: string) {
  if (breweries.length > 10_000) {
    throw new Error("Geocodio accepts at most 10,000 queries per batch; use --state or --limit.");
  }

  const response = await fetch("https://api.geocod.io/v2.2/geocode?limit=1", {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify(
      breweries.map((brewery) => ({
        street: [brewery.address_1, brewery.address_2, brewery.address_3].filter(Boolean).join(" "),
        city: brewery.city,
        state_province: brewery.state_province,
        postal_code: brewery.postal_code,
        country: brewery.country,
      })),
    ),
  });
  if (!response.ok) {
    throw new Error(`Geocodio request failed ${response.status}: ${await response.text()}`);
  }
  const payload = await response.json() as {
    results: { response: { results: GeocodioMatch[] } }[];
  };
  if (!Array.isArray(payload.results) || payload.results.length !== breweries.length) {
    throw new Error(`Geocodio returned ${payload.results?.length ?? 0} results for ${breweries.length} queries.`);
  }

  return breweries.map((brewery, index) => {
    const match = payload.results[index].response.results[0] as GeocodioMatch | undefined;
    if (!match) return { status: "skipped" as const, brewery, reason: "no match", match };
    if (!STREET_LEVEL_TYPES.has(match.accuracy_type)) {
      return { status: "skipped" as const, brewery, reason: match.accuracy_type, match };
    }
    if (match.accuracy < 0.8) {
      return { status: "skipped" as const, brewery, reason: `accuracy ${match.accuracy}`, match };
    }

    const updated = {
      ...brewery,
      longitude: match.location?.lng,
      latitude: match.location?.lat,
    };
    if (
      updated.latitude == null ||
      updated.longitude == null ||
      !Brewery.safeParse(updated).success
    ) {
      return { status: "skipped" as const, brewery, reason: "invalid coordinates", match };
    }
    return { status: "updated" as const, brewery: updated, match, reason: undefined };
  });
}

async function main() {
  const { values } = parseArgs({
    options: {
      apply: { type: "boolean" },
      limit: { type: "string" },
      state: { type: "string" },
    },
  });
  const limit = values.limit === undefined ? undefined : Number(values.limit);
  if (limit !== undefined && (!Number.isInteger(limit) || limit <= 0)) {
    throw new Error("--limit must be a positive integer.");
  }

  const files = globSync(join(import.meta.dirname, "../data/united-states/*.csv"))
    .sort()
    .map((path) => ({
      path,
      breweries: Papa.parse<Brewery>(readFileSync(path, "utf8"), papaParseOptions).data,
    }));
  const eligible = selectBreweries(files.flatMap((file) => file.breweries), { state: values.state });
  const selected = selectBreweries(eligible, { limit });
  const counts = selected.reduce<Record<string, number>>((result, brewery) => {
    result[brewery.state_province] = (result[brewery.state_province] ?? 0) + 1;
    return result;
  }, {});

  console.log(`Selected ${selected.length} of ${eligible.length} eligible breweries.`);
  for (const [state, count] of Object.entries(counts).sort((a, b) => b[1] - a[1])) {
    console.log(`${state}: ${count}`);
  }
  if (!values.apply) {
    console.log("Dry run: no requests or writes. Re-run with --apply to geocode the selected rows.");
    return;
  }
  if (selected.length === 0) return;

  const apiKey = process.env.GEOCODIO_API_KEY;
  if (!apiKey) throw new Error("GEOCODIO_API_KEY is required with --apply.");
  const outcomes = await geocodeBreweries(selected, apiKey);
  const updates = new Map<string, Brewery>();
  let skipped = 0;

  for (const outcome of outcomes) {
    if (outcome.status === "updated") {
      updates.set(outcome.brewery.id, outcome.brewery);
      console.log(
        `Updated ${outcome.brewery.name}: ${outcome.brewery.latitude}, ${outcome.brewery.longitude} ` +
        `(${outcome.match.accuracy_type}, ${outcome.match.accuracy})`,
      );
    } else {
      skipped += 1;
      console.log(`Skipped ${outcome.brewery.name}: ${outcome.reason}`);
    }
  }

  for (const file of files) {
    let changed = false;
    const breweries = file.breweries.map((brewery) => {
      const update = updates.get(brewery.id);
      if (!update) return brewery;
      changed = true;
      return update;
    });
    if (changed) {
      writeFileSync(file.path, Papa.unparse(breweries, { columns: headers, skipEmptyLines: true }));
      console.log(`Wrote ${file.path}`);
    }
  }
  console.log(`Geocoded ${updates.size} breweries; skipped ${skipped}.`);
}

if (import.meta.main) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
