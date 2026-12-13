/** The screen a shopkeeper sees on opening Hisaab. Written by hand, filled by the tools. */

export function homeProgram(): string {
  const now = new Date();
  const date = now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  return `root = Stack([head, kpis, chartCard, billsCard, quick])
head = CardHeader("Sunrise Digital Seva", "${date} · ask below, I will build the screen")
ov = Query("shop_overview", {days: 1}, {today: {in_text: "₹0", count: 0}, week: {in_text: "₹0"}, month: {in_text: "₹0"}, dues: {total_text: "₹0", customers: 0}, daily: [], top_services: []})
kpis = Stack([k1, k2, k3, k4], "row", "s", "stretch", "start", true)
k1 = Card([TextContent("Money in today", "small"), TextContent(ov.today.in_text, "large-heavy"), TextContent(ov.today.count + " entries", "small")])
k2 = Card([TextContent("This week", "small"), TextContent(ov.week.in_text, "large-heavy"), TextContent("last 7 days", "small")])
k3 = Card([TextContent("This month", "small"), TextContent(ov.month.in_text, "large-heavy"), TextContent("last 30 days", "small")])
k4 = Card([TextContent("Pending dues", "small"), TextContent(ov.dues.total_text, "large-heavy"), TextContent(ov.dues.customers + " customers", "small")])
chartCard = Card([InlineHeader("Last 7 days", "Money collected against shop expenses"), BarChart(ov.daily.day, [Series("Collected", ov.daily.in), Series("Expenses", ov.daily.out)], "grouped", null, null, 220)])
bills = Query("list_entries", {days: 1, limit: 6}, {rows: []})
billsCard = Card([InlineHeader("Today's bills", "Newest first"), Table([Col("Time", bills.rows.time), Col("Customer", bills.rows.customer), Col("Service", bills.rows.service), Col("Amount", bills.rows.amount_text, "number"), Col("Status", bills.rows.status)])])
quick = Stack([q1, q2, q3], "row", "s", "start", "start", true)
q1 = Button("Record a new entry", @ToAssistant("Add a new entry"), "primary")
q2 = Button("Who owes me money", @ToAssistant("who owes me money"), "secondary")
q3 = Button("Top services this week", @ToAssistant("which service earned the most this week"), "secondary")`;
}
