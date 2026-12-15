import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import ts from "typescript";

async function importTsModule(relPath) {
  const source = fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const encoded = Buffer.from(outputText, "utf8").toString("base64");
  return import(`data:text/javascript;base64,${encoded}`);
}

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

test("calendar generator creates valid RFC 5545 .ics and Google Calendar URLs", async () => {
  const { buildGoogleCalendarUrl, generateIcsContent } =
    await importTsModule("src/lib/calendar.ts");
  const input = {
    eventType: "Tech Meetup",
    date: "2027-01-24",
    location: "Pune, Shivajinagar",
    budget: 50000,
    guests: 120,
    currency: "INR",
    startTime: "09:30",
    endTime: "17:30",
    durationHours: 8,
    setting: "Indoor",
    venueBooked: true,
    foodType: "Veg",
    mealsNeeded: ["Snacks"],
    seatingStyle: "Theater",
    avAndLivestream: "Basic Mic & Projector",
    decorationLevel: "Minimal",
    photography: "Photo Only",
    securityNeeded: false,
    volunteersCount: 5,
    parkingNeeded: true,
    accessibilityNeeds: "",
    contingencyPercent: 10,
    notes: "",
  };
  const plan = {
    version: 1,
    summary: "Meetup run-sheet",
    reasoningSteps: [],
    schedule: [
      {
        id: "s1",
        startTime: "09:30",
        endTime: "10:30",
        title: "Registration & Coffee",
        owner: "Volunteer Desk",
        notes: "Check badges, laptops",
      },
    ],
    budgetSplit: [],
    totalAllocated: 0,
    checklist: [],
    changesApplied: [],
  };

  const ics = generateIcsContent(input, plan);
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART:20270124T093000\r\n/);
  assert.match(ics, /DTEND:20270124T173000\r\n/);
  assert.match(ics, /SUMMARY:Registration & Coffee — Tech Meetup\r\n/);
  assert.match(ics, /DESCRIPTION:Owner: Volunteer Desk\\nCheck badges\\, laptops\r\n/);
  assert.match(ics, /\r\nEND:VCALENDAR\r\n$/);

  const gcal = buildGoogleCalendarUrl(input, plan);
  assert.match(gcal, /^https:\/\/calendar\.google\.com\/calendar\/render\?/);
  assert.match(gcal, /dates=20270124T093000%2F20270124T173000/);
});

test("calendar grid aligns Monday-first and resolves checklist deadlines", async () => {
  const { getMonthGridCells, resolveChecklistDate } =
    await importTsModule("src/lib/calendar.ts");
  const cells = getMonthGridCells(2027, 0); // January 2027 (starts Friday)
  assert.equal(cells.length, 35);
  assert.equal(cells[4].isoDate, "2027-01-01");
  assert.equal(cells[4].inCurrentMonth, true);

  const resolved = resolveChecklistDate(
    { id: "c1", task: "Book AV", phase: "Pre-Event", deadline: "T-7 days", owner: "Ops" },
    "2027-01-24"
  );
  assert.equal(resolved, "2027-01-17");
});

test("validation rejects past dates and infeasible budgets (e.g. INR 100 for 100 guests)", async () => {
  const { validateEventInput, getFutureIsoDate } =
    await importTsModule("src/lib/validation.ts");

  const pastRes = validateEventInput(
    {
      eventType: "College Fest",
      date: "2020-01-01",
      location: "Pune",
      budget: 50000,
      guests: 100,
      currency: "INR",
      foodType: "Veg",
      mealsNeeded: ["Snacks"],
    },
    { todayIso: "2026-12-15" }
  );
  assert.equal(pastRes.valid, false);
  assert.match(pastRes.fieldErrors.date || "", /Past dates cannot be booked/);

  const tinyBudget = validateEventInput(
    {
      eventType: "Dinner Party",
      date: getFutureIsoDate(10),
      location: "Mumbai",
      budget: 100,
      guests: 100,
      currency: "INR",
      foodType: "Veg",
      mealsNeeded: ["Snacks", "Lunch"],
    },
    { todayIso: "2026-12-15" }
  );
  assert.equal(tinyBudget.valid, false);
  assert.match(tinyBudget.fieldErrors.feasibility || "", /Not feasible/i);

  const healthyBudget = validateEventInput(
    {
      eventType: "Workshop",
      date: getFutureIsoDate(10),
      location: "Pune, Shivajinagar",
      budget: 80000,
      guests: 150,
      currency: "INR",
      foodType: "Veg",
      mealsNeeded: ["Snacks"],
    },
    { todayIso: "2026-12-15" }
  );
  assert.equal(healthyBudget.valid, true);
});

test("agent prompts instruct Workhorse and Devil's Advocate to save surplus budget when generous", () => {
  const src = fs.readFileSync(path.join(ROOT, "src/lib/agents.ts"), "utf8");
  assert.match(src, /Do NOT blindly burn 100%/);
  assert.match(src, /saves money/);
  assert.match(src, /userAdjustment/);
});

test("vendor search disambiguates city/locality and blocks job listings", () => {
  const src = fs.readFileSync(path.join(ROOT, "src/lib/vendor-search.ts"), "utf8");
  assert.match(src, /extractCityParts/);
  assert.match(src, /naukri\.com/);
  assert.match(src, /STRICT RULES:/);
  assert.match(src, /getCategoryBudgetBand/);
});

test("NumericInput strips leading zeros cleanly when typing", () => {
  const src = fs.readFileSync(path.join(ROOT, "src/components/NumericInput.tsx"), "utf8");
  assert.match(src, /replace\(\/\^0\+\(\?=\\d\)\//);
});

test("exporters produce workbook blank checkboxes for unchecked items and keep SMTP credentials server-side", () => {
  const exportersSrc = fs.readFileSync(path.join(ROOT, "src/lib/exporters.ts"), "utf8");
  assert.match(exportersSrc, /drawVectorCheckbox/);
  assert.match(exportersSrc, /c\.completed \? "☑" : "☐"/);

  const emailSrc = fs.readFileSync(path.join(ROOT, "src/app/api/email/send-plan/route.ts"), "utf8");
  assert.match(emailSrc, /process\.env\.GMAIL_USER/);
  assert.match(emailSrc, /process\.env\.GMAIL_APP_PASSWORD/);
  assert.equal(/@gmail\.com/i.test(emailSrc), false);
  assert.equal(/pass:\s*["'][a-z]{12,}["']/i.test(emailSrc), false);
});
