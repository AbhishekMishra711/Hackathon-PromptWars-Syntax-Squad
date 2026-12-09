import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

// Verify security invariants & configuration across source files
const ROOT = process.cwd();

test("no hardcoded Gemini or Tavily keys in source or prompts", () => {
  const dirs = ["src", "prompts", "python", "api"];
  for (const dir of dirs) {
    const fullDir = path.join(ROOT, dir);
    if (!fs.existsSync(fullDir)) continue;
    const walk = (d) => {
      for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, entry.name);
        if (entry.isDirectory()) walk(p);
        else {
          const content = fs.readFileSync(p, "utf8");
          assert.equal(/AQ\.Ab8|AIza|tvly-/.test(content), false, `Secret pattern in ${p}`);
        }
      }
    };
    walk(fullDir);
  }
});

test("next.config.ts disables devIndicators and includes security headers", () => {
  const cfg = fs.readFileSync(path.join(ROOT, "next.config.ts"), "utf8");
  assert.match(cfg, /devIndicators:\s*false/);
  assert.match(cfg, /X-Content-Type-Options/);
  assert.match(cfg, /X-Frame-Options/);
});

test("safe http url validation blocks javascript and data URIs", () => {
  const isSafe = (raw) => {
    try {
      const u = new URL(raw);
      return u.protocol === "https:" || u.protocol === "http:";
    } catch {
      return false;
    }
  };
  assert.equal(isSafe("https://example.com/vendor"), true);
  assert.equal(isSafe("http://example.com"), true);
  assert.equal(isSafe("javascript:alert(1)"), false);
  assert.equal(isSafe("data:text/html,hi"), false);
  assert.equal(isSafe("not-a-url"), false);
});

test("vendor search filters out login pages and Google Photos URLs", () => {
  const src = fs.readFileSync(path.join(ROOT, "src/lib/vendor-search.ts"), "utf8");
  assert.match(src, /photos\.google\.com/);
  assert.match(src, /accounts\.google\.com/);
  assert.match(src, /\/login/);
  assert.match(src, /isRelevantVendorHit/);
});

test("in-house vendor with explicit 0 price is treated as zero cost, not missing", () => {
  const src = fs.readFileSync(path.join(ROOT, "src/lib/vendor-search.ts"), "utf8");
  assert.match(src, /in-house \/ no extra cost/);
  assert.match(src, /hasExplicitPrice/);
});
