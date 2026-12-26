#!/usr/bin/env node
import { readFileSync } from "node:fs";

const MINIMUM_LINES = 95;
const files = readFileSync("coverage/lcov.info", "utf8")
  .split("end_of_record")
  .map((record) => ({
    file: record.match(/^SF:(.+)$/m)?.[1],
    found: Number(record.match(/^LF:(\d+)$/m)?.[1] ?? 0),
    hit: Number(record.match(/^LH:(\d+)$/m)?.[1] ?? 0),
  }))
  .filter(({ file }) => file && !file.includes("/mocks/"));

const failures = [];
for (const { file, found, hit } of files) {
  const pct = found === 0 ? 100 : (hit / found) * 100;
  console.log(`${file}: ${pct.toFixed(2)}% of lines`);
  if (pct < MINIMUM_LINES) failures.push(`${file}: ${pct.toFixed(2)}% is below ${MINIMUM_LINES}%`);
}

if (files.length === 0) failures.push("No contract coverage found in coverage/lcov.info");
if (failures.length > 0) {
  console.error(`\nContract coverage is too low:\n${failures.join("\n")}`);
  process.exit(1);
}
