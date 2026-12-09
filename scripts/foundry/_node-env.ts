/**
 * Scripts run as ES modules under tsx, where `require` is not defined. The
 * catalog services load files through `eval("require")`, so provide it.
 * Import this first in every foundry script.
 */
import { createRequire } from "node:module";

(globalThis as { require?: NodeJS.Require }).require = createRequire(import.meta.url);
