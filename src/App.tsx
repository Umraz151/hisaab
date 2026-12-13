import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import "@openuidev/react-ui/styles/index.css";

import { shopLibrary } from "./lib/library";
import { homeProgram } from "./lib/home";
import { SEED_SCREENS } from "./lib/seeds";
import { systemPrompt } from "./lib/prompt";
import { resetData, toolFns } from "./lib/store";
import {
  PROVIDERS,
  activeProvider,
  cleanProgram,
  defaultSettings,
  loadSettings,
  saveSettings,
  streamCompletion,
  type ModelSettings,
} from "./lib/llm";
import "./styles.css";

interface Screen {
  id: string;
  question: string;
  code: string;
  ts: number;
  source: "home" | "shelf" | "model";
}

const STOP = new Set(["the", "a", "an", "me", "my", "i", "is", "was", "how", "much", "did", "of", "on", "in", "for", "to", "and", "this", "that", "show", "ka", "kya", "hai"]);
const tokens = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9₹ ]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w));

function shelfMatch(question: string) {
  const want = tokens(question);
  let best: { seed: (typeof SEED_SCREENS)[number]; score: number } | null = null;
  for (const seed of SEED_SCREENS) {
    const have = new Set(tokens(seed.question));
    let score = 0;
    for (const w of want) if (have.has(w) || [...have].some((h) => h.startsWith(w) || w.startsWith(h))) score++;
    if (!best || score > best.score) best = { seed, score };
  }
  if (!best) return null;
  return best.score >= Math.max(1, Math.ceil(want.length * 0.34)) ? best.seed : null;
}

const shelfScreens = (): Screen[] =>
  SEED_SCREENS.map((s, i) => ({ id: `seed-${i}`, question: s.question, code: s.code, ts: 0, source: "shelf" as const }));

let seq = 0;
const nextId = () => `s${++seq}-${Date.now().toString(36)}`;

export default function App() {
  const [home] = useState<Screen>(() => ({ id: "home", question: "Today at the shop", code: homeProgram(), ts: Date.now(), source: "home" }));
  const [shelf] = useState<Screen[]>(shelfScreens);
  const [asked, setAsked] = useState<Screen[]>([]);
  const [activeId, setActiveId] = useState("home");
  const [pending, setPending] = useState<{ question: string; code: string } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needModel, setNeedModel] = useState<string | null>(null);
  const [settings, setSettings] = useState<ModelSettings>(() => loadSettings());
  const [showSettings, setShowSettings] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const toolProvider = useMemo(() => toolFns, []);
  const provider = activeProvider(settings);
  const canModel = !provider.needsKey || settings.apiKey.trim().length > 0;
  const active = [...asked, ...shelf, home].find((s) => s.id === activeId) ?? home;

  const open = (id: string) => {
    setActiveId(id);
    setShowCode(false);
    setError(null);
    setNeedModel(null);
    setRailOpen(false);
  };

  const askModel = useCallback(
    async (question: string) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setError(null);
      setNeedModel(null);
      setShowCode(false);
      setRailOpen(false);
      setPending({ question, code: "" });

      const run = (user: string) =>
        streamCompletion({
          settings,
          system: systemPrompt(),
          user,
          signal: controller.signal,
          onDelta: (text) => setPending({ question, code: cleanProgram(text) }),
        });

      try {
        let text = cleanProgram(await run(question));
        if (!/^root\s*=/m.test(text)) {
          text = cleanProgram(
            await run(
              `${question}\n\nYour previous answer did not start with a line like "root = Stack([...])". Reply again with only valid OpenUI Lang for the screen.`,
            ),
          );
        }
        if (!text) throw new Error("The model returned nothing. Try again, or pick another model in Settings.");
        const screen: Screen = { id: nextId(), question, code: text, ts: Date.now(), source: "model" };
        setAsked((prev) => [screen, ...prev].slice(0, 30));
        setActiveId(screen.id);
        setPending(null);
      } catch (e: any) {
        if (e?.name === "AbortError") return;
        setPending(null);
        setError(e?.message ?? "Something went wrong talking to the model.");
      }
    },
    [settings],
  );

  const ask = useCallback(
    (raw: string) => {
      const question = raw.trim();
      if (!question) return;
      if (canModel) {
        void askModel(question);
        return;
      }
      const hit = shelfMatch(question);
      if (hit) {
        const screen = shelf.find((s) => s.question === hit.question);
        if (screen) {
          open(screen.id);
          setNotice(`Opened “${hit.question}” from the shelf. Add a free model key to ask something new.`);
          return;
        }
      }
      setRailOpen(false);
      setPending(null);
      setError(null);
      setNeedModel(question);
    },
    [askModel, canModel, shelf],
  );

  const onAction = useCallback(
    (event: any) => {
      if (event?.type === "open_url") {
        const url = event?.params?.url;
        if (typeof url === "string") window.open(url, "_blank", "noopener");
        return;
      }
      const message = event?.humanFriendlyMessage ?? event?.params?.message;
      if (typeof message === "string" && message.trim()) ask(message);
    },
    [ask],
  );

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const streamed = pending && pending.code.length > 40 ? pending.code : null;
  const mode = canModel ? "model" : "shelf";

  return (
    <div className="app" data-pending={pending ? "1" : "0"} data-mode={mode} data-error={error ? "1" : "0"} data-asked={asked.length}>
      <aside className={`rail ${railOpen ? "rail-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">ह</div>
          <div>
            <div className="brand-name">Hisaab</div>
            <div className="brand-sub">Sunrise Digital Seva</div>
          </div>
        </div>

        <button className={`new-screen ${active.id === "home" ? "is-active" : ""}`} onClick={() => open("home")}>
          <span>Today at the shop</span>
          <span className="kbd">⌂</span>
        </button>

        <div className="rail-label">Screens on the shelf</div>
        <div className="history">
          {shelf.map((s) => (
            <button key={s.id} className={`history-item ${s.id === activeId ? "is-active" : ""}`} onClick={() => open(s.id)}>
              <span className="history-q">{s.question}</span>
            </button>
          ))}

          {asked.length > 0 && <div className="rail-label rail-label-inline">Asked just now</div>}
          {asked.map((s) => (
            <button key={s.id} className={`history-item ${s.id === activeId ? "is-active" : ""}`} onClick={() => open(s.id)}>
              <span className="history-q">{s.question}</span>
              <span className="history-time">
                {new Date(s.ts).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
              </span>
            </button>
          ))}
        </div>

        <div className="rail-foot">
          <button className="model-pill" onClick={() => setShowSettings(true)}>
            <span className={`dot ${canModel ? "dot-ok" : "dot-warn"}`} />
            <span className="model-text">
              <strong>{canModel ? provider.label : "Shelf only"}</strong>
              <em>{canModel ? settings.model : "add a free key to ask anything"}</em>
            </span>
          </button>
        </div>
      </aside>

      <main className="stage">
        <header className="stage-head">
          <button className="rail-toggle" onClick={() => setRailOpen((v) => !v)} aria-label="Screens">
            ☰
          </button>
          <div className="stage-title">
            <h1>{pending ? pending.question : active.question}</h1>
            <p>
              {pending
                ? "Writing the screen…"
                : active.source === "home"
                  ? "Every number below is read live from the shop ledger."
                  : active.source === "shelf"
                    ? "A saved screen. The program is the same, the numbers are live."
                    : "Written by the model just now, filled by the shop's tools."}
            </p>
          </div>
          <div className="stage-actions">
            <button className="ghost" onClick={() => setShowCode((v) => !v)}>
              {showCode ? "Hide OpenUI Lang" : "OpenUI Lang"}
            </button>
          </div>
        </header>

        <div className="canvas">
          {notice && <div className="notice">{notice}</div>}

          {error && (
            <div className="error-card">
              <strong>That did not come back.</strong>
              <p>{error}</p>
              <div className="error-actions">
                <button onClick={() => askModel(active.question)}>Try again</button>
                <button className="ghost" onClick={() => setShowSettings(true)}>
                  Model settings
                </button>
              </div>
            </div>
          )}

          {needModel && (
            <div className="need-model">
              <h2>“{needModel}” needs a model</h2>
              <p>
                The screens on the shelf already cover the questions this shop asks every day. A new question is
                written by a model, and that needs a free key, stored only in this browser.
              </p>
              <ol>
                <li>Open openrouter.ai and sign in with Google. No card.</li>
                <li>Keys → Create key → copy it.</li>
                <li>Paste it here. Gemini and Groq work the same way.</li>
              </ol>
              <div className="error-actions">
                <button onClick={() => setShowSettings(true)}>Add a free key</button>
                <button className="ghost" onClick={() => setNeedModel(null)}>
                  Back to the shelf
                </button>
              </div>
            </div>
          )}

          {pending && !streamed && (
            <div className="thinking">
              <div className="skeleton w60" />
              <div className="skeleton-row">
                <div className="skeleton" />
                <div className="skeleton" />
                <div className="skeleton" />
              </div>
              <div className="skeleton tall" />
            </div>
          )}

          <div className={`screen-card ${pending ? "is-pending" : ""}`}>
            {pending ? (
              streamed ? (
                <Renderer key={`pending-${pending.question}`} response={streamed} library={shopLibrary} isStreaming onAction={onAction} toolProvider={toolProvider} />
              ) : null
            ) : (
              <Renderer key={active.id} response={active.code} library={shopLibrary} onAction={onAction} toolProvider={toolProvider} />
            )}
          </div>

          {showCode && !pending && (
            <div className="code-wrap">
              <div className="code-head">What the model wrote. The renderer draws it, the tools fill it.</div>
              <pre className="code-view">{active.code}</pre>
            </div>
          )}
        </div>

        <div className="composer-wrap">
          <div className="chips">
            {["Sales today", "Who owes me money", "Top service this week", "Add 500 from Ramesh for PAN card"].map((s) => (
              <button key={s} className="chip" onClick={() => ask(s)} disabled={!!pending}>
                {s}
              </button>
            ))}
          </div>
          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              const input = e.currentTarget.elements.namedItem("q") as HTMLInputElement;
              ask(input.value);
              input.value = "";
            }}
          >
            <input
              name="q"
              placeholder={
                canModel
                  ? "Ask the shop: sales today, who owes me money, add 500 from Ramesh…"
                  : "Ask the shop. Everyday questions open a saved screen; new ones need a free key."
              }
              autoComplete="off"
              disabled={!!pending}
            />
            <button type="submit" className="ask" disabled={!!pending}>
              {pending ? "…" : "Ask"}
            </button>
          </form>
          <div className="fineprint">
            Screens are OpenUI Lang. The model writes the program, your shop's tools fill it in, and the numbers never
            leave this browser.
          </div>
        </div>
      </main>

      {showSettings && (
        <Settings
          settings={settings}
          onClose={() => setShowSettings(false)}
          onSave={(s) => {
            setSettings(s);
            saveSettings(s);
            setShowSettings(false);
          }}
        />
      )}
    </div>
  );
}

function Settings({
  settings,
  onSave,
  onClose,
}: {
  settings: ModelSettings;
  onSave: (s: ModelSettings) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<ModelSettings>(settings);
  const preset = activeProvider(draft);

  const choose = (id: string) => {
    const p = PROVIDERS.find((x) => x.id === id)!;
    setDraft({ ...draft, providerId: p.id, baseUrl: p.baseUrl, model: p.model });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Model</h2>
        <p className="modal-note">
          Hisaab asks a model to write each new screen. Any free key works and nothing here costs money. The key stays
          in this browser.
        </p>

        <label className="field">
          <span>Provider</span>
          <select value={draft.providerId} onChange={(e) => choose(e.target.value)}>
            {PROVIDERS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Endpoint</span>
          <input value={draft.baseUrl} onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })} />
        </label>

        <label className="field">
          <span>Model</span>
          <input value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })} />
        </label>

        {preset.needsKey && (
          <label className="field">
            <span>API key</span>
            <input
              type="password"
              value={draft.apiKey}
              placeholder="stored only in this browser"
              onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
            />
          </label>
        )}

        <p className="modal-hint">{preset.note}</p>

        <div className="modal-actions">
          <button
            className="ghost"
            onClick={() => {
              if (confirm("Reset the demo shop data back to its first day?")) {
                resetData();
                location.reload();
              }
            }}
          >
            Reset shop data
          </button>
          <div className="spacer" />
          <button className="ghost" onClick={() => setDraft(defaultSettings())}>
            Defaults
          </button>
          <button className="primary" onClick={() => onSave(draft)}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
