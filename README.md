# Hisaab

**Ask your shop, get the screen.**

Hisaab is a counter assistant for a small Indian shop. Instead of answering in paragraphs, it answers with a working screen: KPI cards, a chart, a table of dues, or a prefilled form, built for the question the shopkeeper just typed and filled with the shop's own numbers.

Built for **Rack It Up 2026** (48-hour online hackathon by Karma Enterprises, 11-13 December 2026).

- Live app: https://hisaab-umraz.surge.sh
- Demo video (40s): https://hisaab-umraz.surge.sh/demo.mp4

## How it works

1. The shopkeeper types `aaj ka total` or `kisko paisa dena hai`, often in Hinglish.
2. A model writes the answer as an **OpenUI Lang** program using a trimmed component library (cards, charts, tables, forms).
3. The program's `Query` calls run against the shop ledger in the browser. Every figure on screen comes from a tool result, so the assistant never invents a number.
4. Write intents (`add 500 from Ramesh for PAN card`) render a prefilled `Form` with a `Mutation`; the shopkeeper presses Save and the ledger updates.

There is no backend. The ledger lives in the browser (`localStorage`), so counter data never leaves the phone.

## Screens on the shelf

Eleven saved programs answer the everyday questions with no model key at all: today's total, who owes money, top services this week, last ten bills, shop expenses this month, one customer's history, a new entry, a payment, unpaid bills, week-on-week comparison. Open-ended questions need a free key pasted into Settings: OpenRouter, Google AI Studio (Gemini), Groq, or any OpenAI-compatible endpoint including a local Ollama server.

## Run it

```bash
npm install
npm run dev
```

## Stack

React 19, TypeScript, Vite, and [OpenUI](https://www.openui.com/) (`@openuidev/react-lang` renderer, `@openuidev/react-ui` components, `@openuidev/lang-core` prompt builder), with streaming OpenAI-compatible chat completions.

## Layout

- `src/App.tsx` - the shell: rail of saved screens, the ask box, the renderer, settings.
- `src/lib/prompt.ts` - system prompt: preamble, worked examples, rules.
- `src/lib/library.ts` - the 31 components Hisaab exposes to the model.
- `src/lib/toolspec.ts` - tool schemas the model may wire into a screen.
- `src/lib/store.ts` - the ledger (customers, entries, dues) and the tool functions.
- `src/lib/seeds.ts` - the eleven saved screens.
- `src/lib/home.ts` - the screen shown on open, written by hand.
- `src/lib/llm.ts` - provider presets and streaming client.
- `src/styles.css` - the counter UI.
