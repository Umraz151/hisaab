/**
 * Starter screens. The model drafted these; the ones that pointed at fields the tools
 * do not return were repaired by hand. Each screen is a program: it re-runs on live
 * ledger data every time it opens.
 */
export const SEED_SCREENS: { question: string; code: string }[] = [
  {
    question: "sales today",
    code: `root = Stack([head, kpis, chartCard, billsCard])
head = CardHeader("Money in today", "Today's totals, live from the ledger")
ov = Query("shop_overview", {days: 1}, {today: {in_text: "₹0", count: 0}, week: {in_text: "₹0"}, dues: {total_text: "₹0", customers: 0}, daily: []})
kpis = Stack([k1, k2, k3], "row", "s", "stretch", "start", true)
k1 = Card([TextContent("Collected today", "small"), TextContent(ov.today.in_text, "large-heavy"), TextContent(ov.today.count + " entries", "small")])
k2 = Card([TextContent("This week", "small"), TextContent(ov.week.in_text, "large-heavy"), TextContent("last 7 days", "small")])
k3 = Card([TextContent("Pending dues", "small"), TextContent(ov.dues.total_text, "large-heavy"), TextContent(ov.dues.customers + " customers", "small")])
chartCard = Card([InlineHeader("Last 7 days", "Money in against money out"), BarChart(ov.daily.day, [Series("Collected", ov.daily.in), Series("Expenses", ov.daily.out)], "grouped", null, null, 200)])
bills = Query("list_entries", {days: 1, limit: 5}, {rows: []})
billsCard = Card([InlineHeader("Today's bills", "Newest first"), Table([Col("When", bills.rows.time), Col("Customer", bills.rows.customer), Col("Service", bills.rows.service), Col("Amount", bills.rows.amount_text, "number")])])`,
  },
  {
    question: "who owes me money",
    code: `root = Stack([head, kpis, tbl, acts])
dues = Query("dues", {}, {total_text: "₹0", count: 0, rows: []})
head = CardHeader("Who owes you money", dues.count + " customers, " + dues.total_text + " pending")
kpis = Stack([k1, k2], "row", "s", "stretch", "start", true)
k1 = Card([TextContent("Pending total", "small"), TextContent(dues.total_text, "large-heavy")])
k2 = Card([TextContent("Customers", "small"), TextContent(dues.count, "large-heavy"), TextContent("oldest bill first", "small")])
tbl = Table([Col("Customer", dues.rows.customer), Col("Owes", dues.rows.amount_text, "number"), Col("Last visit", dues.rows.last), Col("", @Each(dues.rows, "d", Button("Remind", @ToAssistant("Draft a payment reminder for " + d.customer), "secondary", "normal", "small")))])
acts = Buttons([Button("Record a payment", @ToAssistant("A customer has paid part of what they owe"), "primary")])`,
  },
  {
    question: "which service earned the most this week",
    code: `root = Stack([head, chartCard, tbl])
data = Query("service_breakdown", {days: 7}, {total_text: "₹0", rows: []})
head = CardHeader("Top services this week", data.total_text + " collected across the counter")
chartCard = Card([InlineHeader("Where the money came from", "Collected per service, last 7 days"), PieChart(data.rows.service, data.rows.amount, "donut")])
tbl = Table([Col("Service", data.rows.service), Col("Collected", data.rows.amount_text, "number"), Col("Bills", data.rows.count, "number"), Col("Share %", data.rows.share, "number")])`,
  },
  {
    question: "show me the last 10 bills",
    code: `root = Stack([head, tbl, acts])
bills = Query("list_entries", {days: 30, limit: 10}, {rows: []})
head = CardHeader("Last 10 bills", "Newest first, across the shop")
tbl = Table([Col("When", bills.rows.time), Col("Customer", bills.rows.customer), Col("Service", bills.rows.service), Col("Amount", bills.rows.amount_text, "number"), Col("Status", bills.rows.status)])
acts = Buttons([Button("Add an entry", @ToAssistant("Add a new entry"), "primary"), Button("Only the unpaid ones", @ToAssistant("Show me the bills that are still unpaid"), "secondary")])`,
  },
  {
    question: "how much did I spend on the shop this month",
    code: `root = Stack([head, kpis, tbl])
ov = Query("shop_overview", {days: 30}, {month: {out_text: "₹0", out_count: 0, in_text: "₹0", net_text: "₹0"}})
head = CardHeader("Shop spending this month", "Money that left the counter")
kpis = Stack([k1, k2, k3], "row", "s", "stretch", "start", true)
k1 = Card([TextContent("Spent", "small"), TextContent(ov.month.out_text, "large-heavy"), TextContent(ov.month.out_count + " expenses", "small")])
k2 = Card([TextContent("Collected", "small"), TextContent(ov.month.in_text, "large-heavy")])
k3 = Card([TextContent("Net kept", "small"), TextContent(ov.month.net_text, "large-heavy")])
exp = Query("list_entries", {days: 30, direction: "out", limit: 10}, {rows: []})
tbl = Card([InlineHeader("Where it went", "Biggest recent expenses"), Table([Col("When", exp.rows.time), Col("Head", exp.rows.service), Col("Amount", exp.rows.amount_text, "number"), Col("By", exp.rows.member)])])`,
  },
  {
    question: "Ramesh ka hisaab",
    code: `root = Stack([head, kpis, tbl, acts])
acc = Query("customer_lookup", {name: "Ramesh"}, {found: 0, top: {phone: "", last_visit: "—", paid_total_text: "₹0", due_text: "₹0", visits: 0, recent: []}})
head = CardHeader("Ramesh Kumar", acc.top.phone + " · last visit " + acc.top.last_visit)
kpis = Stack([k1, k2], "row", "s", "stretch", "start", true)
k1 = Card([TextContent("Paid so far", "small"), TextContent(acc.top.paid_total_text, "large-heavy"), TextContent(acc.top.visits + " visits", "small")])
k2 = Card([TextContent("Pending due", "small"), TextContent(acc.top.due_text, "large-heavy")])
tbl = Card([InlineHeader("Recent entries", "Newest first"), Table([Col("Date", acc.top.recent.date), Col("Service", acc.top.recent.service), Col("Amount", acc.top.recent.amount_text, "number"), Col("Status", acc.top.recent.status)])])
acts = Buttons([Button("Draft a reminder", @ToAssistant("Draft a payment reminder for Ramesh Kumar"), "secondary"), Button("Record a payment", @ToAssistant("Ramesh Kumar paid part of what he owes"), "primary")])`,
  },
  {
    question: "add 500 from Ramesh for PAN card",
    code: `root = Stack([head, form, saved])
head = CardHeader("New entry", "Check the details, then save")
$customer = "Ramesh Kumar"
$service = "PAN Card"
$amount = "500"
$mode = "upi"
save = Mutation("create_entry", {customer: $customer, service: $service, amount: $amount, mode: $mode, paid: true})
form = Form("entry", btns, [f1, f2, f3, f4])
f1 = FormControl("Customer", Input("customer", "Name on the bill", "text", {required: true}, $customer))
f2 = FormControl("Service", Select("service", [SelectItem("Aadhaar Update", "Aadhaar Update"), SelectItem("PAN Card", "PAN Card"), SelectItem("Voter ID", "Voter ID"), SelectItem("Money Transfer", "Money Transfer"), SelectItem("Train Ticket", "Train Ticket"), SelectItem("Flight Ticket", "Flight Ticket"), SelectItem("Electricity Bill", "Electricity Bill"), SelectItem("Passport Form", "Passport Form"), SelectItem("Print & Scan", "Print & Scan"), SelectItem("Other", "Other")], null, {required: true}, $service))
f3 = FormControl("Amount", Input("amount", "500", "number", {required: true, numeric: true}, $amount))
f4 = FormControl("Paid by", Select("mode", [SelectItem("cash", "Cash"), SelectItem("upi", "UPI"), SelectItem("card", "Card")], null, null, $mode))
btns = Buttons([Button("Save entry", @Run(save), "primary")])
saved = save.status == "success" ? Callout("success", "Saved", save.message) : save.status == "error" ? Callout("error", "Not saved", save.error) : null`,
  },
  {
    question: "how was this week compared to last week",
    code: `root = Stack([head, kpis, chartCard])
ov = Query("shop_overview", {days: 7}, {week: {in_text: "₹0", count: 0}, prev_week: {in_text: "₹0", count: 0}, daily: []})
head = CardHeader("This week against last week", "Money collected, week by week")
kpis = Stack([k1, k2], "row", "s", "stretch", "start", true)
k1 = Card([TextContent("This week", "small"), TextContent(ov.week.in_text, "large-heavy"), TextContent(ov.week.count + " bills", "small")])
k2 = Card([TextContent("Last week", "small"), TextContent(ov.prev_week.in_text, "large-heavy"), TextContent(ov.prev_week.count + " bills", "small")])
chartCard = Card([InlineHeader("Daily money in", "Last 7 days"), LineChart(ov.daily.day, [Series("Collected", ov.daily.in)])])`,
  },
  {
    question: "record a payment",
    code: `root = Stack([head, whoOwes, form, done])
dues = Query("dues", {}, {total_text: "₹0", count: 0, rows: []})
head = CardHeader("Record a payment", "Settle the oldest bill first")
whoOwes = Card([InlineHeader("Still pending", dues.total_text + " across " + dues.count + " customers"), Table([Col("Customer", dues.rows.customer), Col("Owes", dues.rows.amount_text, "number"), Col("Last visit", dues.rows.last)])])
$customer = ""
$amount = ""
$mode = "cash"
pay = Mutation("record_payment", {customer: $customer, amount: $amount, mode: $mode})
form = Form("pay", btns, [f1, f2, f3])
f1 = FormControl("Customer", Input("customer", "Name as it appears above", "text", {required: true}, $customer))
f2 = FormControl("Amount received", Input("amount", "0", "number", {required: true, numeric: true}, $amount))
f3 = FormControl("Paid by", Select("mode", [SelectItem("cash", "Cash"), SelectItem("upi", "UPI"), SelectItem("card", "Card")], null, null, $mode))
btns = Buttons([Button("Record payment", @Run(pay), "primary")])
done = pay.status == "success" ? Callout("success", "Payment recorded", pay.message) : pay.status == "error" ? Callout("error", "Not recorded", pay.error) : null`,
  },
  {
    question: "add a new entry",
    code: `root = Stack([head, form, saved])
head = CardHeader("New entry", "Fill the bill, then save it")
$customer = ""
$service = "Aadhaar Update"
$amount = ""
$mode = "cash"
save = Mutation("create_entry", {customer: $customer, service: $service, amount: $amount, mode: $mode, paid: true})
form = Form("entry", btns, [f1, f2, f3, f4])
f1 = FormControl("Customer", Input("customer", "Name on the bill, or Walk-in", "text", {required: true}, $customer))
f2 = FormControl("Service", Select("service", [SelectItem("Aadhaar Update", "Aadhaar Update"), SelectItem("PAN Card", "PAN Card"), SelectItem("Voter ID", "Voter ID"), SelectItem("Money Transfer", "Money Transfer"), SelectItem("Train Ticket", "Train Ticket"), SelectItem("Flight Ticket", "Flight Ticket"), SelectItem("Electricity Bill", "Electricity Bill"), SelectItem("Passport Form", "Passport Form"), SelectItem("Print & Scan", "Print & Scan"), SelectItem("Other", "Other")], null, {required: true}, $service))
f3 = FormControl("Amount", Input("amount", "0", "number", {required: true, numeric: true}, $amount))
f4 = FormControl("Paid by", Select("mode", [SelectItem("cash", "Cash"), SelectItem("upi", "UPI"), SelectItem("card", "Card")], null, null, $mode))
btns = Buttons([Button("Save entry", @Run(save), "primary")])
saved = save.status == "success" ? Callout("success", "Saved", save.message) : save.status == "error" ? Callout("error", "Not saved", save.error) : null`,
  },
  {
    question: "show me the unpaid bills",
    code: `root = Stack([head, tbl, acts])
bills = Query("list_entries", {days: 30, status: "due", limit: 20}, {rows: []})
head = CardHeader("Bills not yet paid", "The money still sitting outside the counter")
tbl = Table([Col("When", bills.rows.time), Col("Customer", bills.rows.customer), Col("Service", bills.rows.service), Col("Amount", bills.rows.amount_text, "number")])
acts = Buttons([Button("Record a payment", @ToAssistant("record a payment"), "primary"), Button("Who owes the most", @ToAssistant("who owes me money"), "secondary")])`,
  },
];
