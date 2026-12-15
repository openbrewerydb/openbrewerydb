// Self-check for types.ts. Run with: npm run check:types
import assert from "node:assert/strict";
import { Brewery } from "./types.ts";

const brewery = {
  id: "123e4567-e89b-12d3-a456-426614174000",
  name: "Test Brewery",
  brewery_type: "micro",
  city: "Hamilton",
  state_province: "Pembroke",
  country: "Bermuda",
};

assert.equal(Brewery.parse({ ...brewery, postal_code: null }).postal_code, null);
assert.equal(Brewery.parse({ ...brewery, postal_code: " HM 12 " }).postal_code, "HM 12");

console.log("types: ok");
