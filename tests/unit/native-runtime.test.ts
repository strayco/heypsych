/**
 * Native runtime boundary (D-017).
 *
 * The customer product runs without language-model inference: no model SDK,
 * no model-provider API host, no model credential. AI is used upstream to
 * research and build assets (scripts/, docs/, data/ via review), never at
 * request time. This test fails the build if that boundary is crossed in
 * shipped code or dependencies.
 *
 * If a future internal tool needs a model, it lives outside src/ and outside
 * `dependencies` (devDependencies or its own package), and nothing in src/
 * imports it.
 */

import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");

const MODEL_PACKAGES = [
  /^openai$/,
  /^@anthropic-ai\//,
  /^@ai-sdk\//,
  /^ai$/,
  /^langchain$/,
  /^@langchain\//,
  /^@google\/generative-ai$/,
  /^@google\/genai$/,
  /^cohere-ai$/,
  /^@mistralai\//,
  /^ollama$/,
  /^replicate$/,
  /^@huggingface\//,
  /^groq-sdk$/,
  /^together-ai$/,
  /^@aws-sdk\/client-bedrock-runtime$/,
];

const MODEL_HOSTS = [
  "api.openai.com",
  "api.anthropic.com",
  "generativelanguage.googleapis.com",
  "aiplatform.googleapis.com",
  "api.cohere.ai",
  "api.cohere.com",
  "api.mistral.ai",
  "openrouter.ai/api",
  "api.groq.com",
  "api.together.xyz",
  "api.perplexity.ai",
  "bedrock-runtime.",
  "api-inference.huggingface.co",
  "api.replicate.com",
];

const MODEL_ENV = /\b(OPENAI|ANTHROPIC|GEMINI|GOOGLE_GENERATIVE_AI|COHERE|MISTRAL|GROQ|TOGETHER|OPENROUTER|PERPLEXITY|REPLICATE|HUGGINGFACE)_API_KEY\b/;

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "__tests__") continue;
      out.push(...sourceFiles(full));
    } else if (/\.(ts|tsx|js|mjs|cjs)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const files = sourceFiles(path.join(ROOT, "src"));
const importRe = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)["']([^"']+)["']/g;

describe("native runtime: no language-model inference in the customer product", () => {
  it("scans the shipped source tree", () => {
    expect(files.length).toBeGreaterThan(500);
  });

  it("no shipped module imports a model SDK", () => {
    const offenders: string[] = [];
    for (const file of files) {
      const text = fs.readFileSync(file, "utf8");
      for (const match of text.matchAll(importRe)) {
        if (MODEL_PACKAGES.some((re) => re.test(match[1]))) offenders.push(`${path.relative(ROOT, file)} → ${match[1]}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("no shipped module calls a model-provider API host or reads a model credential", () => {
    const offenders: string[] = [];
    for (const file of files) {
      const text = fs.readFileSync(file, "utf8");
      for (const host of MODEL_HOSTS) if (text.includes(host)) offenders.push(`${path.relative(ROOT, file)} → ${host}`);
      if (MODEL_ENV.test(text)) offenders.push(`${path.relative(ROOT, file)} → model API key`);
    }
    expect(offenders).toEqual([]);
  });

  it("no package in the production dependency graph (lockfile, transitive) is a model SDK", () => {
    // Structural, not textual: every non-dev package the lockfile resolves.
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, "package-lock.json"), "utf8")) as {
      packages: Record<string, { dev?: boolean; devOptional?: boolean }>;
    };
    const prod = Object.entries(lock.packages)
      .filter(([key, meta]) => key.startsWith("node_modules/") && !meta.dev && !meta.devOptional)
      .map(([key]) => key.slice(key.lastIndexOf("node_modules/") + "node_modules/".length));
    expect(prod.length).toBeGreaterThan(50);
    expect([...new Set(prod.filter((name) => MODEL_PACKAGES.some((re) => re.test(name))))]).toEqual([]);
  });

  it("no runtime dependency is a model SDK", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")) as { dependencies?: Record<string, string> };
    const deps = Object.keys(pkg.dependencies ?? {});
    expect(deps.filter((d) => MODEL_PACKAGES.some((re) => re.test(d)))).toEqual([]);
  });
});
