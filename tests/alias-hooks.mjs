// Lets the test runner understand the "@/..." shortcut used in the source code.
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
export async function resolve(specifier, context, next) {
  if (specifier.startsWith("@/")) {
    const base = fileURLToPath(new URL("../src/" + specifier.slice(2), import.meta.url));
    for (const cand of [base + ".ts", base + "/index.ts", base]) {
      if (existsSync(cand)) return next(pathToFileURL(cand).href, context);
    }
  }
  return next(specifier, context);
}
