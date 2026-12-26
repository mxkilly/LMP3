import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { extname, join, relative } from "node:path";

const MALFORMED_TEXT = /[ÃÂ�]|â(?:€|‚|ƒ|„|…|†|‡|ˆ|‰|Š|‹|Œ|Ž|‘|’|“|”|•|–|—|˜|™|š|›|œ|ž|Ÿ)/;

async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return [".ts", ".tsx", ".css"].includes(extname(entry.name)) ? [path] : [];
  }));
  return nested.flat();
}

test("source display text contains no common UTF-8 mojibake markers", async () => {
  const files = await sourceFiles(new URL("../src", import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:)/, ""));
  const violations: string[] = [];

  for (const file of files) {
    const lines = (await readFile(file, "utf8")).split(/\r?\n/);
    lines.forEach((line, index) => {
      if (MALFORMED_TEXT.test(line)) violations.push(`${relative(process.cwd(), file)}:${index + 1}`);
    });
  }

  assert.deepEqual(violations, [], `malformed display text found in:\n${violations.join("\n")}`);
});
