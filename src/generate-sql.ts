import { writeFileSync, readFileSync } from "fs";
import { join } from "path";
import Papa from "papaparse";
import pgpromise from "pg-promise";
import { papaParseOptions, headers } from "./config.ts";
import { Brewery } from "./types.ts";

const pgp = pgpromise({
  capSQL: true,
});
const tableCreateTemplatePath = join(
  import.meta.dirname,
  "./templates/breweries-table-create.sql"
);
const csvPath = join(import.meta.dirname, "../breweries.csv");
const sqlPath = join(import.meta.dirname, "../breweries.sql");

const releaseDate = process.env.OBDB_RELEASE_DATE ?? new Date().toISOString().slice(0, 10);
const parsedReleaseDate = new Date(`${releaseDate}T00:00:00Z`);
if (
  !/^\d{4}-\d{2}-\d{2}$/.test(releaseDate) ||
  Number.isNaN(parsedReleaseDate.getTime()) ||
  parsedReleaseDate.toISOString().slice(0, 10) !== releaseDate
) {
  throw new Error(`Invalid OBDB_RELEASE_DATE '${releaseDate}'; expected YYYY-MM-DD`);
}
const dateString = releaseDate.replaceAll("-", "");
const cs = new pgp.helpers.ColumnSet(headers, {
  table: {
    table: `breweries_${dateString}`,
    schema: "breweries",
  },
});
const tableCreateSql = readFileSync(tableCreateTemplatePath, {
  encoding: "utf-8",
});
const tableCreateSqlTemplate = tableCreateSql.replaceAll(
  "{{date}}",
  dateString
);

try {
  const data = readFileSync(csvPath, { encoding: "utf-8" });
  const result = Papa.parse<Brewery>(data, papaParseOptions);
  const breweries = result.data;
  console.log(`📖 Read ${breweries.length} rows from ${csvPath}...`);

  let sql = pgp.helpers.insert(breweries, cs);

  writeFileSync(sqlPath, tableCreateSqlTemplate + sql);

  console.log(`✅ Wrote ${sql.length} bytes to ${sqlPath}...`);
} catch (error) {
  console.error(error);
  process.exit(1);
}
