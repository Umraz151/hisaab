/**
 * Build-time: ask a real model for the starter screens, so the app has a shelf of
 * model-written OpenUI Lang programs that work before anyone adds a key.
 *
 * Uses a compact prompt (the library's own component signatures plus a short brief)
 * because the free endpoint caps the request at 16,000 characters.
 *
 * Run: node --experimental-strip-types scripts/gen-seeds.ts
 */
import fs from "node:fs";
import { shopLibrary } from "../src/lib/library.ts";
import { TOOL_SPECS } from "../src/lib/toolspec.ts";

const QUESTIONS = [
  "sales today",
  "who owes me money",
  "which service earned the most this week",
  "show me the last 10 bills",
  "how much did I spend on the shop this month",
  "Ramesh ka hisaab",
  "add 500 from Ramesh for PAN card",
  "how was this week compared to last week",
];

const fullPrompt = shopLibrary.prompt({});
const signatures = fullPrompt.slice(
  fullPrompt.indexOf("## Component Signatures"),
  fullPrompt.indexOf("## Built-in Functions"),
);

const BRIEF = `You are Hisaab, the counter assistant at Sunrise Digital Seva, a neighbourhood shop in Bengaluru (Aadhaar updates, PAN cards, tickets, bill payments, money transfers). The shopkeeper types short questions, often Hinglish.

Your ENTIRE answer is OpenUI Lang. No prose, no markdown, no code fences.

What a good screen looks like:
- root = Stack([...]) on the first line.
- A CardHeader naming the answer ("Money in today"), then two to four blocks: KPI cards for headline numbers, a chart for a trend, a Table for rows of people or bills, a Form when something has to be written.
- One or two buttons at the end for the obvious next move.
- Six to eighteen statements. Nothing else.

Hard rules:
- Every number comes from a Query on a tool below. Never invent data.
- Use the *_text fields (in_text, amount_text, total_text, net_text) for money: they already carry ₹ and Indian commas.
- Arguments are positional, strings in double quotes, one statement per line.
- Tables are column-oriented: Table([Col("Customer", dues.rows.customer), Col("Owes", dues.rows.amount_text, "number")]).
- To add or record something, render a prefilled Form with a Mutation and let the shopkeeper press the button. Never run a mutation on its own.
- Built-ins you may use: @Count, @Sum, @Avg, @Filter, @Sort, @Each, @Round.
- If the tools cannot answer, show the closest useful block plus a Callout("info", ...). Never fall back to prose.

Tools available to Query(name, args, default):
${TOOL_SPECS.map((t) => `- ${t.name}(${Object.keys((t.inputSchema as any).properties ?? {}).join(", ")}): ${t.description}`).join("\n")}
`;

const EXAMPLES = `Example 1 — "sales today":
root = Stack([head, kpis, chartCard])
head = CardHeader("Money in today", "Saturday, 12 December")
ov = Query("shop_overview", {days: 1}, {today: {in_text: "₹0", count: 0}, week: {in_text: "₹0"}, dues: {total_text: "₹0", customers: 0}, daily: []})
kpis = Stack([k1, k2, k3], "row", "s", "stretch", "start", true)
k1 = Card([TextContent("Collected", "small"), TextContent(ov.today.in_text, "large-heavy"), TextContent(ov.today.count + " entries", "small")])
k2 = Card([TextContent("This week", "small"), TextContent(ov.week.in_text, "large-heavy")])
k3 = Card([TextContent("Pending dues", "small"), TextContent(ov.dues.total_text, "large-heavy"), TextContent(ov.dues.customers + " customers", "small")])
chartCard = Card([InlineHeader("Last 7 days", "Money in against money out"), BarChart(ov.daily.day, [Series("In", ov.daily.in), Series("Out", ov.daily.out)])])

Example 2 — "who owes me money":
root = Stack([head, tbl])
dues = Query("dues", {}, {total_text: "₹0", count: 0, rows: []})
head = CardHeader("Who owes you money", dues.count + " customers, " + dues.total_text + " pending")
tbl = Table([Col("Customer", dues.rows.customer), Col("Owes", dues.rows.amount_text, "number"), Col("Bills", dues.rows.entries, "number"), Col("Last visit", dues.rows.last), Col("Action", @Each(dues.rows, "d", Button("Remind", @ToAssistant("Draft a payment reminder for " + d.customer), "secondary", "normal", "small")))])`;

const SYSTEM = `${BRIEF}\n${signatures}\n${EXAMPLES}`;

const ENDPOINT = "https://text.pollinations.ai/openai";

async function ask(question: string): Promise<string> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "openai",
      temperature: 0.2,
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: question },
      ],
    }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const json: any = await res.json();
  return json.choices?.[0]?.message?.content ?? "";
}

function clean(raw: string) {
  let text = raw.trim();
  const fence = text.match(/```(?:openui|openui-lang|txt)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1];
  return text
    .split("\n")
    .filter((line) => {
      const t = line.trim();
      if (!t) return false;
      if (t.startsWith("```")) return false;
      return /^[$A-Za-z_][\w$]*\s*=/.test(t);
    })
    .join("\n")
    .trim();
}

console.error("system chars:", SYSTEM.length);

// resumable: keep what is already on the shelf, add up to BUDGET new screens per run
const seedPath = new URL("../src/lib/seeds.ts", import.meta.url);
let existing: { question: string; code: string }[] = [];
try {
  const mod = await import(seedPath.href);
  existing = mod.SEED_SCREENS ?? [];
} catch {
  existing = [];
}
const done = new Set(existing.map((s) => s.question));
const todo = QUESTIONS.filter((q) => !done.has(q));
const BUDGET = Number(process.env.BUDGET ?? 2);

const out: { question: string; code: string }[] = [...existing];
let made = 0;
for (const q of todo) {
  if (made >= BUDGET) break;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const started = Date.now();
      const code = clean(await ask(q));
      const hasRoot = /^root\s*=/m.test(code);
      console.error(`${q} -> ${code.length} chars, root=${hasRoot}, ${Date.now() - started}ms`);
      if (hasRoot && code.length > 80) {
        out.push({ question: q, code });
        made++;
        break;
      }
    } catch (e: any) {
      const msg = String(e.message ?? "");
      const wait = Number(msg.match(/Retry after (\d+)/)?.[1] ?? 0);
      console.error(`${q} attempt ${attempt} failed: ${msg.slice(0, 120)}`);
      if (wait) await new Promise((r) => setTimeout(r, (wait + 2) * 1000));
      else await new Promise((r) => setTimeout(r, 4000));
    }
  }
}

const order = QUESTIONS.map((q) => out.find((s) => s.question === q)).filter(Boolean);
const file = `/** Screens written by the model at build time. They re-run on live data every time they open. */
export const SEED_SCREENS = ${JSON.stringify(order, null, 2)} as { question: string; code: string }[];
`;
fs.writeFileSync(seedPath, file);
console.error(`shelf now holds ${order.length} of ${QUESTIONS.length} screens`);
