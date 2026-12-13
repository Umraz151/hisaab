/**
 * Hisaab data layer: a small shop ledger kept in the browser.
 * Everything the assistant shows comes from here through the tool functions below.
 */

export type Direction = "in" | "out";

export interface Customer {
  id: string;
  name: string;
  phone: string;
  since: string;
}

export interface Entry {
  id: string;
  ts: string; // ISO
  customerId: string | null;
  customerName: string;
  service: string;
  amount: number;
  paid: boolean;
  direction: Direction;
  mode: "cash" | "upi" | "card";
  member: string;
  note?: string;
}

export interface ShopData {
  shop: { name: string; owner: string; members: string[] };
  customers: Customer[];
  entries: Entry[];
  version: number;
}

export const SERVICES = [
  "Aadhaar Update",
  "PAN Card",
  "Voter ID",
  "Money Transfer",
  "Train Ticket",
  "Flight Ticket",
  "Electricity Bill",
  "Passport Form",
  "Print & Scan",
  "Other",
];

const KEY = "hisaab.shop.v1";
const MEMBERS = ["Imran", "Sana", "Vikram"];

/* ------------------------------------------------------------------ */
/* deterministic seed so the demo always looks the same                */
/* ------------------------------------------------------------------ */

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CUSTOMER_SEED: [string, string][] = [
  ["Ramesh Kumar", "9845012345"],
  ["Lakshmi Bai", "9880123456"],
  ["Suresh Gowda", "9900112233"],
  ["Ayesha Khan", "9741234567"],
  ["Manjunath S", "9845567890"],
  ["Priya Nair", "9632233445"],
  ["Iqbal Ahmed", "9900887766"],
  ["Deepa Rao", "9739988776"],
  ["Vinod Shetty", "9845334455"],
  ["Fatima Begum", "9886655443"],
  ["Ravi Prasad", "9740011223"],
  ["Ganesh P", "9845009988"],
];

const SERVICE_PRICE: Record<string, [number, number]> = {
  "Aadhaar Update": [150, 300],
  "PAN Card": [250, 500],
  "Voter ID": [100, 200],
  "Money Transfer": [80, 450],
  "Train Ticket": [90, 260],
  "Flight Ticket": [350, 820],
  "Electricity Bill": [30, 60],
  "Passport Form": [400, 700],
  "Print & Scan": [20, 100],
  Other: [50, 200],
};

const SERVICE_LIST = Object.keys(SERVICE_PRICE);

export function seedData(): ShopData {
  const rnd = mulberry32(20261212);
  const now = new Date();
  const customers: Customer[] = CUSTOMER_SEED.map(([name, phone], i) => ({
    id: `c${i + 1}`,
    name,
    phone,
    since: new Date(now.getTime() - (200 + i * 17) * 864e5).toISOString(),
  }));

  const entries: Entry[] = [];
  let n = 0;
  const pick = <T,>(arr: T[]) => arr[Math.floor(rnd() * arr.length)];

  for (let dayBack = 20; dayBack >= 0; dayBack--) {
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayBack);
    const weekday = dayStart.getDay();
    const busy = weekday === 0 ? 2 : weekday === 6 ? 7 : 5;
    const count = busy + Math.floor(rnd() * 3);
    for (let k = 0; k < count; k++) {
      const service = pick(SERVICE_LIST);
      const [lo, hi] = SERVICE_PRICE[service];
      const amount = Math.round((lo + rnd() * (hi - lo)) / 10) * 10;
      const hasCustomer = rnd() > 0.12;
      const customer = hasCustomer ? pick(customers) : null;
      const hour = dayBack === 0 ? 9 + Math.floor(rnd() * 2) : 9 + Math.floor(rnd() * 11);
      const minute = Math.floor(rnd() * 60);
      const ts = new Date(dayStart.getTime());
      ts.setHours(hour, minute, 0, 0);
      // A few recent entries are still unpaid, which is what "who owes me" shows.
      const unpaid = dayBack <= 6 && rnd() > 0.72 && !!customer;
      entries.push({
        id: `e${++n}`,
        ts: ts.toISOString(),
        customerId: customer?.id ?? null,
        customerName: customer?.name ?? "Walk-in",
        service,
        amount,
        paid: !unpaid,
        direction: "in",
        mode: rnd() > 0.55 ? "upi" : "cash",
        member: pick(MEMBERS),
      });
    }
    // a shop expense most evenings
    if (rnd() > 0.55) {
      const ts = new Date(dayStart.getTime());
      ts.setHours(19, 30, 0, 0);
      entries.push({
        id: `e${++n}`,
        ts: ts.toISOString(),
        customerId: null,
        customerName: "Shop expense",
        service: pick(["Stationery", "Tea & snacks", "Printer ink", "Auto fare"]),
        amount: Math.round((60 + rnd() * 340) / 10) * 10,
        paid: true,
        direction: "out",
        mode: "cash",
        member: pick(MEMBERS),
      });
    }
  }
  entries.sort((a, b) => a.ts.localeCompare(b.ts));
  return {
    shop: { name: "Sunrise Digital Seva", owner: "Imran", members: MEMBERS },
    customers,
    entries,
    version: 1,
  };
}

/* ------------------------------------------------------------------ */
/* persistence                                                         */
/* ------------------------------------------------------------------ */

let data: ShopData = load();

function load(): ShopData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ShopData;
      if (parsed?.entries?.length) return parsed;
    }
  } catch {
    /* first run or storage blocked */
  }
  const seeded = seedData();
  persist(seeded);
  return seeded;
}

function persist(next: ShopData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore quota / private mode */
  }
}

export function getData(): ShopData {
  return data;
}

export function resetData(): ShopData {
  data = seedData();
  persist(data);
  return data;
}

function save() {
  persist(data);
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

export const rupee = (n: number) =>
  "₹" + Math.round(n).toLocaleString("en-IN", { maximumFractionDigits: 0 });

const startOfDay = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export function dayLabel(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

export function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function inRange(iso: string, days: number) {
  const from = startOfDay();
  from.setDate(from.getDate() - (days - 1));
  const d = new Date(iso);
  return d >= from && d <= new Date();
}

const sum = (rows: Entry[], dir?: Direction) =>
  rows.filter((r) => (dir ? r.direction === dir : true)).reduce((a, r) => a + r.amount, 0);

function bucket(rows: Entry[]) {
  const moneyIn = sum(rows, "in");
  const moneyOut = sum(rows, "out");
  return {
    in: moneyIn,
    out: moneyOut,
    net: moneyIn - moneyOut,
    in_text: rupee(moneyIn),
    out_text: rupee(moneyOut),
    net_text: rupee(moneyIn - moneyOut),
    count: rows.length,
    in_count: rows.filter((r) => r.direction === "in").length,
    out_count: rows.filter((r) => r.direction === "out").length,
  };
}

export function duesRows() {
  const byCustomer = new Map<string, { customer: string; amount: number; entries: number; last: string; phone: string }>();
  for (const e of data.entries) {
    if (e.paid || !e.customerId || e.direction !== "in") continue;
    const key = e.customerId;
    const cur = byCustomer.get(key) ?? {
      customer: e.customerName,
      amount: 0,
      entries: 0,
      last: e.ts,
      phone: data.customers.find((c) => c.id === key)?.phone ?? "",
    };
    cur.amount += e.amount;
    cur.entries += 1;
    if (e.ts > cur.last) cur.last = e.ts;
    byCustomer.set(key, cur);
  }
  return [...byCustomer.values()].sort((a, b) => b.amount - a.amount);
}

/* ------------------------------------------------------------------ */
/* tools the model can call through Query() / Mutation()               */
/* ------------------------------------------------------------------ */

const wait = (ms = 120) => new Promise((r) => setTimeout(r, ms));

export const toolFns: Record<string, (args: any) => Promise<any>> = {
  async shop_overview(args: any) {
    await wait();
    const days = Number(args?.days ?? 1) || 1;
    const rows = data.entries.filter((e) => inRange(e.ts, days));
    const today = bucket(data.entries.filter((e) => inRange(e.ts, 1)));
    const prevRows = data.entries.filter((e) => {
      const t = new Date(e.ts);
      const from = startOfDay();
      from.setDate(from.getDate() - 13);
      const to = startOfDay();
      to.setDate(to.getDate() - 7);
      return t >= from && t < to;
    });
    const prev_week = bucket(prevRows);
    const week = bucket(data.entries.filter((e) => inRange(e.ts, 7)));
    const month = bucket(data.entries.filter((e) => inRange(e.ts, 30)));
    const range = bucket(rows);

    const serviceMap = new Map<string, { service: string; amount: number; count: number }>();
    for (const e of rows.filter((r) => r.direction === "in")) {
      const cur = serviceMap.get(e.service) ?? { service: e.service, amount: 0, count: 0 };
      cur.amount += e.amount;
      cur.count += 1;
      serviceMap.set(e.service, cur);
    }
    const services = [...serviceMap.values()].sort((a, b) => b.amount - a.amount);

    const daily: { day: string; in: number; out: number; in_text: string; out_text: string }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = startOfDay();
      d.setDate(d.getDate() - i);
      const rowsOfDay = data.entries.filter((e) => {
        const t = new Date(e.ts);
        return t >= d && t < new Date(d.getTime() + 864e5);
      });
      daily.push({
        day: d.toLocaleDateString("en-IN", { weekday: "short" }),
        in: sum(rowsOfDay, "in"),
        out: sum(rowsOfDay, "out"),
        in_text: rupee(sum(rowsOfDay, "in")),
        out_text: rupee(sum(rowsOfDay, "out")),
      });
    }

    const dues = duesRows();
    return {
      range_days: days,
      range,
      today,
      week,
      month,
      prev_week,
      dues: {
        total: dues.reduce((a, d) => a + d.amount, 0),
        total_text: rupee(dues.reduce((a, d) => a + d.amount, 0)),
        customers: dues.length,
      },
      top_services: services.map((s) => ({ ...s, amount_text: rupee(s.amount) })),
      daily,
      customers: data.customers.length,
    };
  },

  async list_entries(args: any) {
    await wait();
    const days = Number(args?.days ?? 7) || 7;
    const limit = Math.min(Number(args?.limit ?? 12) || 12, 40);
    let rows = data.entries.filter((e) => inRange(e.ts, days));
    if (args?.direction === "in" || args?.direction === "out") {
      rows = rows.filter((e) => e.direction === args.direction);
    }
    if (args?.service) rows = rows.filter((e) => e.service === args.service);
    if (args?.status === "due") rows = rows.filter((e) => !e.paid);
    if (args?.status === "paid") rows = rows.filter((e) => e.paid);
    if (args?.customer) {
      const q = String(args.customer).toLowerCase();
      rows = rows.filter((e) => e.customerName.toLowerCase().includes(q));
    }
    rows = rows.slice().sort((a, b) => b.ts.localeCompare(a.ts)).slice(0, limit);
    return {
      rows: rows.map((e) => ({
        time: `${dayLabel(e.ts)} ${timeLabel(e.ts)}`,
        date: dayLabel(e.ts),
        customer: e.customerName,
        service: e.service,
        amount: e.amount,
        amount_text: rupee(e.amount),
        mode: e.mode,
        member: e.member,
        status: e.paid ? "Paid" : "Due",
        paid_text: e.paid ? "Paid" : "Due",
        direction: e.direction,
      })),
      total: rows.reduce((a, r) => a + r.amount, 0),
    };
  },

  async dues(_args: any) {
    await wait();
    const rows = duesRows();
    const total = rows.reduce((a, r) => a + r.amount, 0);
    return {
      total,
      total_text: rupee(total),
      count: rows.length,
      rows: rows.map((r) => ({
        customer: r.customer,
        phone: r.phone,
        amount: r.amount,
        amount_text: rupee(r.amount),
        entries: r.entries,
        last: dayLabel(r.last),
      })),
    };
  },

  async service_breakdown(args: any) {
    await wait();
    const days = Number(args?.days ?? 7) || 7;
    const rows = data.entries.filter((e) => inRange(e.ts, days) && e.direction === "in");
    const map = new Map<string, { service: string; amount: number; count: number }>();
    for (const e of rows) {
      const cur = map.get(e.service) ?? { service: e.service, amount: 0, count: 0 };
      cur.amount += e.amount;
      cur.count += 1;
      map.set(e.service, cur);
    }
    const list = [...map.values()].sort((a, b) => b.amount - a.amount);
    const total = list.reduce((a, s) => a + s.amount, 0);
    return {
      days,
      total,
      total_text: rupee(total),
      rows: list.map((s) => ({
        ...s,
        amount_text: rupee(s.amount),
        share: total ? Math.round((s.amount / total) * 100) : 0,
      })),
    };
  },

  async customer_lookup(args: any) {
    await wait();
    const q = String(args?.name ?? "").trim().toLowerCase();
    const matches = data.customers.filter((c) => c.name.toLowerCase().includes(q));
    const out = matches.slice(0, 3).map((c) => {
      const rows = data.entries.filter((e) => e.customerId === c.id);
      const unpaid = rows.filter((e) => !e.paid && e.direction === "in");
      const paidTotal = sum(rows.filter((r) => r.paid), "in");
      const dueTotal = unpaid.reduce((a, e) => a + e.amount, 0);
      const recent = rows
          .slice(-5)
          .reverse()
          .map((e) => ({
            date: dayLabel(e.ts),
            service: e.service,
            amount: e.amount,
            amount_text: rupee(e.amount),
            status: e.paid ? "Paid" : "Due",
            paid_text: e.paid ? "Paid" : "Due",
          }));
      return {
        name: c.name,
        phone: c.phone,
        visits: rows.length,
        paid_total: paidTotal,
        paid_total_text: rupee(paidTotal),
        due: dueTotal,
        due_text: rupee(dueTotal),
        pending: dueTotal,
        pending_text: rupee(dueTotal),
        last_visit: rows.length ? dayLabel(rows[rows.length - 1].ts) : "—",
        recent,
        entries: recent,
      };
    });
    return { query: args?.name ?? "", found: out.length, customers: out, top: out[0] ?? null };
  },

  async create_entry(args: any) {
    await wait(220);
    const amount = Math.round(Number(args?.amount));
    const name = String(args?.customer ?? "Walk-in").trim() || "Walk-in";
    if (!Number.isFinite(amount) || amount <= 0) {
      return { status: "error", error: "Amount must be a number greater than zero." };
    }
    const known = data.customers.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (!known && name !== "Walk-in") {
      data.customers.push({
        id: `c${data.customers.length + 1}`,
        name,
        phone: String(args?.phone ?? ""),
        since: new Date().toISOString(),
      });
    }
    const customer = data.customers.find((c) => c.name.toLowerCase() === name.toLowerCase());
    const entry: Entry = {
      id: `e${data.entries.length + 1}${Date.now().toString().slice(-4)}`,
      ts: new Date().toISOString(),
      customerId: customer?.id ?? null,
      customerName: name,
      service: String(args?.service ?? "Other"),
      amount,
      paid: args?.paid === false ? false : true,
      direction: args?.direction === "out" ? "out" : "in",
      mode: ["cash", "upi", "card"].includes(args?.mode) ? args.mode : "cash",
      member: data.shop.owner,
      note: args?.note ? String(args.note) : undefined,
    };
    data.entries.push(entry);
    save();
    return {
      status: "success",
      id: entry.id,
      message: `${entry.service} · ${rupee(amount)} recorded for ${name}${entry.paid ? "" : " as due"}.`,
      entry: {
        customer: name,
        service: entry.service,
        amount_text: rupee(amount),
        status: entry.paid ? "Paid" : "Due",
      },
    };
  },

  async record_payment(args: any) {
    await wait(220);
    const name = String(args?.customer ?? "").trim();
    const amount = Math.round(Number(args?.amount));
    if (!name) return { status: "error", error: "Which customer paid?" };
    if (!Number.isFinite(amount) || amount <= 0) {
      return { status: "error", error: "Amount must be a number greater than zero." };
    }
    const unpaid = data.entries
      .filter((e) => !e.paid && e.direction === "in" && e.customerName.toLowerCase() === name.toLowerCase())
      .sort((a, b) => a.ts.localeCompare(b.ts));
    if (!unpaid.length) return { status: "error", error: `${name} has nothing pending.` };
    let left = amount;
    let settled = 0;
    for (const e of unpaid) {
      if (left >= e.amount) {
        e.paid = true;
        left -= e.amount;
        settled += e.amount;
      }
    }
    if (settled === 0) {
      return {
        status: "error",
        error: `The oldest pending bill for ${name} is ${rupee(unpaid[0].amount)}. Record at least that much, or add it as a part payment.`,
      };
    }
    data.entries.push({
      id: `e${data.entries.length + 1}${Date.now().toString().slice(-4)}`,
      ts: new Date().toISOString(),
      customerId: unpaid[0].customerId,
      customerName: name,
      service: "Payment received",
      amount: settled,
      paid: true,
      direction: "in",
      mode: ["cash", "upi", "card"].includes(args?.mode) ? args.mode : "cash",
      member: data.shop.owner,
    });
    save();
    return {
      status: "success",
      message: `${rupee(settled)} received from ${name}.`,
      settled: settled,
      settled_text: rupee(settled),
      remaining: Math.max(0, unpaid.reduce((a, e) => a + (e.paid ? 0 : e.amount), 0)),
    };
  },

  async send_reminder(args: any) {
    await wait(200);
    const name = String(args?.customer ?? "");
    const row = duesRows().find((d) => d.customer.toLowerCase() === name.toLowerCase());
    if (!row) return { status: "error", error: `${name} has nothing pending.` };
    return {
      status: "success",
      message: `Reminder drafted for ${name} on ${row.phone}: "${row.customer}, your pending balance at ${data.shop.name} is ${rupee(row.amount)}. Please pay when you visit. Thank you."`,
    };
  },
};
