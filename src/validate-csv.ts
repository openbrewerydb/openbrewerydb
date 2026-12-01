import { readFileSync, globSync } from "fs";
import { join } from "path";
import Papa from "papaparse";
import { Brewery } from "./types.ts";
import { papaParseOptions } from "./config.ts";

export function countLineEndings(csv: string) {
  const crlf = (csv.match(/\r\n/g) || []).length;
  const lf = (csv.match(/\n/g) || []).length - crlf;
  return { crlf, lf };
}

function validateFiles(files: string[]) {
  let valid = true;
  let totalErrors = 0;

  for (let file of files) {
    console.log(`📋 Validating ${file}...`);
    const csv = readFileSync(file, { encoding: "utf-8" });

    const { crlf, lf } = countLineEndings(csv);
    if (crlf > 0 && lf > 0) {
      valid = false;
      const message = `${file}: mixed line endings (${crlf} CRLF, ${lf} LF). Normalize, e.g.: sed -i 's/\\r*$/\\r/' ${file}`;
      console.log(`🛑 ${message}`);
      totalErrors += 1;
      continue;
    }

    const breweries = Papa.parse<Brewery>(csv, papaParseOptions);

    let errors = [];
    for (let error of breweries.errors) {
      valid = false;
      errors.push({
        brewery: `row ${error.row ?? "?"}`,
        error: error,
      });
      console.log(`${file}: ${error.message} (row ${error.row ?? "?"})`);
    }

    for (let data of breweries.data) {
      const result = Brewery.safeParse(data);
      if (!result.success) {
        for (let error of result.error.issues) {
          // IDs are added during the maintance workflow so ignore for now
          if (error.code === 'invalid_type' && error.path[0] === 'id') {
            continue;
          }
          valid = false;

          errors.push({
            brewery: data.name,
            error: error,
          });
          console.log(
            `${data.name}: ${error.path.join(" > ")} - ${error.message}`
          );
        }
      }
    }
    if (errors.length) {
      console.log(`🛑 There are ${errors.length} errors!\n`);
    }
    totalErrors += errors.length;
  }

  return { valid, totalErrors };
}

const main = async () => {
  const startTime = new Date().getTime();
  const fileGlob = join(import.meta.dirname, "../data/**/*.csv");

  // Validate individual files
  let files = globSync(fileGlob).sort();
  const filesResult = validateFiles(files);

  // Separately validate full dataset CSV
  const fullDatasetResult = validateFiles([
    join(import.meta.dirname, "../breweries.csv"),
  ]);

  const resultText =
    filesResult.valid && fullDatasetResult.valid
      ? `✅  All ${files.length + 1} files are valid!`
      : `🛑 ${
          filesResult.totalErrors + fullDatasetResult.totalErrors
        } errors were found.`;

  console.log(`${resultText} (${new Date().getTime() - startTime}ms)`);

  if (!filesResult.valid || !fullDatasetResult.valid) {
    throw new Error("invalid");
  }
};

if (import.meta.main) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
