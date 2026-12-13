/**
 * The tools the model may wire into a screen, described for the system prompt.
 * Every number on screen comes from one of these; the model never invents data.
 */

const s = (type: string, description: string) => ({ type, description });

export const TOOL_SPECS = [
  {
    name: "shop_overview",
    description:
      "Totals for the shop over a window: money in, money out, net and entry count for the range plus fixed today/week/month totals, pending dues total, top services, and a 7-day daily series for charts.",
    inputSchema: {
      type: "object",
      properties: { days: s("number", "Window length in days. 1 = today only, 7 = last 7 days, 30 = last 30 days.") },
      required: [],
    },
    outputSchema: {
      type: "object",
      properties: {
        range: s("object", "{in,out,net,in_text,out_text,net_text,count} for the requested window"),
        today: s("object", "same shape, today only"),
        week: s("object", "same shape, last 7 days"),
        month: s("object", "same shape, last 30 days"),
        dues: s("object", "{total,total_text,customers}"),
        top_services: s("array", "[{service,amount,amount_text,count}] ranked by amount"),
        daily: s("array", "[{day,in,out,in_text,out_text}] last 7 days, oldest first"),
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "list_entries",
    description:
      "The individual entries (bills, services, expenses) newest first, filtered by window, direction, service or customer name.",
    inputSchema: {
      type: "object",
      properties: {
        days: s("number", "Window length in days, default 7."),
        direction: s("string", '"in" for money collected, "out" for shop expenses.'),
        service: s("string", "Exact service name, e.g. \"PAN Card\"."),
        customer: s("string", "Customer name or part of it."),
        status: s("string", '"due" for bills not yet paid, "paid" for settled ones.'),
        limit: s("number", "Max rows, default 12, max 40."),
      },
      required: [],
    },
    outputSchema: {
      type: "object",
      properties: {
        rows: s("array", "[{time,customer,service,amount,amount_text,mode,member,status,direction}]"),
        total: s("number", "Sum of the returned amounts"),
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "dues",
    description: "Every customer who still owes money, with the pending amount, how many bills, and the last visit.",
    inputSchema: { type: "object", properties: {}, required: [] },
    outputSchema: {
      type: "object",
      properties: {
        total: s("number", "Total pending"),
        total_text: s("string", "Formatted, e.g. ₹2,450"),
        count: s("number", "How many customers owe money"),
        rows: s("array", "[{customer,phone,amount,amount_text,entries,last}] biggest first"),
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "service_breakdown",
    description: "Money collected per service over a window, with share of the total. Use for ranking services.",
    inputSchema: {
      type: "object",
      properties: { days: s("number", "Window length in days, default 7.") },
      required: [],
    },
    outputSchema: {
      type: "object",
      properties: {
        total: s("number", "All services together"),
        total_text: s("string", "Formatted"),
        rows: s("array", "[{service,amount,amount_text,count,share}] share is a percentage number"),
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "customer_lookup",
    description: "One customer's record: visits, total paid, pending due, last visit, and their recent entries.",
    inputSchema: {
      type: "object",
      properties: { name: s("string", "Customer name, or part of it.") },
      required: ["name"],
    },
    outputSchema: {
      type: "object",
      properties: {
        found: s("number", "How many matched"),
        customers: s("array", "[{name,phone,visits,paid_total,paid_total_text,due,due_text,last_visit,recent:[{date,service,amount,amount_text,status}]}]"),
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "create_entry",
    description:
      "Write one new entry to the ledger. Only run this from a button the shopkeeper pressed; never on its own.",
    inputSchema: {
      type: "object",
      properties: {
        customer: s("string", "Customer name. Use \"Walk-in\" when no name was given."),
        phone: s("string", "Phone number, only when the customer is new."),
        service: s("string", "One of: Aadhaar Update, PAN Card, Voter ID, Money Transfer, Train Ticket, Flight Ticket, Electricity Bill, Passport Form, Print & Scan, Other."),
        amount: s("number", "Rupees, greater than zero."),
        paid: s("boolean", "true if the money was collected now, false to keep it as a due."),
        mode: s("string", "cash, upi or card."),
        direction: s("string", '"in" for money collected, "out" for an expense.'),
        note: s("string", "Optional short note."),
      },
      required: ["customer", "service", "amount", "paid"],
    },
    outputSchema: {
      type: "object",
      properties: {
        status: s("string", 'success or error'),
        message: s("string", "Confirmation line to show the shopkeeper"),
        error: s("string", "Only when status is error"),
      },
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: "record_payment",
    description:
      "Settle a customer's pending bills with money they just paid, oldest bill first. Only run from a button the shopkeeper pressed.",
    inputSchema: {
      type: "object",
      properties: {
        customer: s("string", "Customer name"),
        amount: s("number", "Rupees received now"),
        mode: s("string", "cash, upi or card."),
      },
      required: ["customer", "amount"],
    },
    outputSchema: {
      type: "object",
      properties: {
        status: s("string", "success or error"),
        message: s("string", "Confirmation line"),
        remaining: s("number", "Still pending after this payment"),
        error: s("string", "Only when status is error"),
      },
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: "send_reminder",
    description: "Draft a WhatsApp-style payment reminder for a customer who owes money. Shows the text; nothing is sent.",
    inputSchema: {
      type: "object",
      properties: { customer: s("string", "Customer name") },
      required: ["customer"],
    },
    outputSchema: {
      type: "object",
      properties: {
        status: s("string", "success or error"),
        message: s("string", "The reminder text"),
      },
    },
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
] as const;

export const TOOL_NAMES = TOOL_SPECS.map((t) => t.name);
