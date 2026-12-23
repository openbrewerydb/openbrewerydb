// Self-check for geocode.ts. Run with: npm run check:geocode
import assert from "node:assert/strict";
import { geocodeBreweries, selectBreweries, STREET_LEVEL_TYPES } from "./geocode.ts";
import { Brewery } from "./types.ts";

const brewery: Brewery = {
  id: "123e4567-e89b-12d3-a456-426614174000",
  name: "Test Brewery",
  brewery_type: "micro",
  address_1: "123 Main St",
  address_2: null,
  address_3: null,
  city: "Albany",
  state_province: "New York",
  postal_code: "12207",
  country: "United States",
  phone: null,
  website_url: null,
  longitude: null,
  latitude: null,
};

const eligible = selectBreweries([
  brewery,
  { ...brewery, id: "closed", brewery_type: "closed" },
  { ...brewery, id: "planning", brewery_type: "planning" },
  { ...brewery, id: "no-address", address_1: null },
  { ...brewery, id: "geocoded", longitude: -73.7, latitude: 42.6 },
  { ...brewery, id: "canada", country: "Canada" },
  { ...brewery, id: "colorado", state_province: "Colorado" },
  { ...brewery, id: "partial", longitude: -73.7 },
]);
assert.deepEqual(eligible.map((row) => row.id), [brewery.id, "colorado", "partial"]);
assert.deepEqual(selectBreweries(eligible, { state: "new york" }).map((row) => row.id), [brewery.id, "partial"]);

const originalFetch = globalThis.fetch;
let requestUrl = "";
let requestInit: RequestInit | undefined;
globalThis.fetch = (async (input: unknown, init?: RequestInit) => {
  requestUrl = String(input);
  requestInit = init;
  return Response.json({
    results: [{
      response: {
        results: [{
          formatted_address: "123 Main St, Albany, NY 12207",
          location: { lat: 42.6526, lng: -73.7562 },
          accuracy: 1,
          accuracy_type: "rooftop",
        }],
      },
    }],
  });
}) as typeof fetch;

const outcomes = await geocodeBreweries([{ ...brewery, address_2: "Suite 2" }], "secret");
globalThis.fetch = originalFetch;
assert.equal(outcomes[0].status, "updated");
assert.deepEqual(outcomes[0].brewery, {
  ...brewery,
  address_2: "Suite 2",
  longitude: -73.7562,
  latitude: 42.6526,
});
assert.equal(requestUrl, "https://api.geocod.io/v2.2/geocode?limit=1");
assert.equal(requestInit?.method, "POST");
assert.deepEqual(requestInit?.headers, {
  authorization: "Bearer secret",
  "content-type": "application/json",
});
assert.deepEqual(JSON.parse(String(requestInit?.body)), [{
  street: "123 Main St Suite 2",
  city: "Albany",
  state_province: "New York",
  postal_code: "12207",
  country: "United States",
}]);
assert.doesNotMatch(requestUrl, /secret/);

const acceptedTypes = [...STREET_LEVEL_TYPES];
const qualityMatches = [
  ...acceptedTypes.map((accuracy_type) => ({
    formatted_address: "123 Main St, Albany, NY 12207",
    location: { lat: 42.6526, lng: -73.7562 },
    accuracy: 0.8,
    accuracy_type,
  })),
  {
    formatted_address: "Albany, NY",
    location: { lat: 42.6, lng: -73.7 },
    accuracy: 1,
    accuracy_type: "place",
  },
  {
    formatted_address: "123 Main Street, Albany, NY",
    location: { lat: 42.6, lng: -73.7 },
    accuracy: 0.79,
    accuracy_type: "rooftop",
  },
  {
    formatted_address: "Invalid",
    location: { lat: 91, lng: -73.7 },
    accuracy: 1,
    accuracy_type: "rooftop",
  },
  {
    formatted_address: "Missing location",
    accuracy: 1,
    accuracy_type: "rooftop",
  },
];
globalThis.fetch = (async () => Response.json({
  results: [
    ...qualityMatches.map((match) => ({ response: { results: [match] } })),
    { response: { results: [] } },
  ],
})) as typeof fetch;
const qualityOutcomes = await geocodeBreweries(
  Array.from({ length: qualityMatches.length + 1 }, () => ({ ...brewery })),
  "secret",
);
globalThis.fetch = originalFetch;
assert.deepEqual(qualityOutcomes.map((outcome) => outcome.status), [
  ...acceptedTypes.map(() => "updated"),
  "skipped",
  "skipped",
  "skipped",
  "skipped",
  "skipped",
]);
assert.deepEqual(
  qualityOutcomes.slice(acceptedTypes.length).map((outcome) => outcome.reason),
  ["place", "accuracy 0.79", "invalid coordinates", "invalid coordinates", "no match"],
);

globalThis.fetch = (async () => new Response("bad key", { status: 403 })) as typeof fetch;
await assert.rejects(geocodeBreweries([{ ...brewery }], "secret"), /403: bad key/);
globalThis.fetch = (async () => Response.json({ results: [] })) as typeof fetch;
await assert.rejects(geocodeBreweries([{ ...brewery }], "secret"), /returned 0 results for 1 queries/);
globalThis.fetch = (async () => Response.json({ results: [{}] })) as typeof fetch;
await assert.rejects(geocodeBreweries([{ ...brewery }], "secret"));
globalThis.fetch = (async () => {
  throw new Error("fetch should not be called");
}) as typeof fetch;
await assert.rejects(
  geocodeBreweries(Array.from({ length: 10_001 }, () => ({ ...brewery })), "secret"),
  /10,000/,
);
globalThis.fetch = originalFetch;

console.log("geocode: ok");
