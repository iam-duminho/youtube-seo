"use client";

import { useRef, useState, type FormEvent } from "react";
import { label, SAMPLE_URL } from "@/lib/i18n";
import { HTML_MAX_BYTES, type BilingualSuggestion, type Suggestion } from "@/lib/types";

export function Studio() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [html, setHtml] = useState("");
  const [htmlName, setHtmlName] = useState("");
  const [duration, setDuration] = useState("8:00");
  const [times, setTimes] = useState("");
  const [music, setMusic] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<BilingualSuggestion | null>(null);
  const [copied, setCopied] = useState("");
  const copy = label("vi");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/suggest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          url,
          duration,
          times,
          music,
          ...(html ? { html } : {}),
          bridge: { apiKey, baseUrl, model },
        }),
      });
      const payload = (await response.json()) as BilingualSuggestion | { error?: string };
      if (!response.ok || !("vi" in payload) || !("en" in payload)) {
        setError("error" in payload && payload.error ? payload.error : copy.working);
        return;
      }
      setResult(payload);
    } catch {
      setError("Không gửi được yêu cầu.");
    } finally {
      setLoading(false);
    }
  }

  async function onHtmlFile(file: File | undefined) {
    if (!file) {
      clearHtml();
      return;
    }
    if (file.size > HTML_MAX_BYTES) {
      clearHtml();
      setError(copy.htmlTooLarge);
      return;
    }
    try {
      const text = (await file.text()).trim();
      if (!text.includes("<")) {
        clearHtml();
        setError(copy.htmlUnreadable);
        return;
      }
      setHtml(text);
      setHtmlName(file.name);
      setError("");
    } catch {
      clearHtml();
      setError(copy.htmlUnreadable);
    }
  }

  function clearHtml() {
    setHtml("");
    setHtmlName("");
    if (fileRef.current) fileRef.current.value = "";
  }

  async function copyText(id: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopied(id);
    window.setTimeout(() => setCopied((current) => (current === id ? "" : current)), 1600);
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6">
      <header className="max-w-3xl">
        <p className="font-display text-sm tracking-[0.16em] text-accent uppercase">{copy.eyebrow}</p>
        <h1 className="font-display mt-2 text-4xl leading-tight text-balance sm:text-5xl">{copy.title}</h1>
        <p className="mt-3 max-w-2xl text-lg leading-8 text-muted">{copy.lede}</p>
      </header>

      <form onSubmit={onSubmit} className="grid gap-6 rounded-3xl border border-line bg-card p-5 shadow-[0_20px_60px_-40px_rgba(60,30,10,0.45)] sm:p-7">
        <label className="grid gap-2">
          <span className="text-sm font-medium">{copy.productLink}</span>
          <input
            required
            type="url"
            name="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder={SAMPLE_URL}
            className="rounded-2xl border border-line bg-background px-4 py-3 outline-none focus:border-accent"
          />
          <button
            type="button"
            onClick={() => setUrl(SAMPLE_URL)}
            className="w-fit text-sm text-accent underline-offset-4 hover:underline"
          >
            {copy.sample}
          </button>
        </label>

        <div className="grid gap-2">
          <label className="grid gap-2">
            <span className="text-sm font-medium">{copy.htmlPage}</span>
            <input
              ref={fileRef}
              type="file"
              name="html"
              accept=".html,.htm,text/html"
              onChange={(event) => void onHtmlFile(event.target.files?.[0])}
              className="block w-full rounded-2xl border border-line bg-background px-4 py-3 text-sm file:mr-4 file:rounded-full file:border-0 file:bg-accent file:px-4 file:py-2 file:font-medium file:text-accent-ink"
            />
          </label>
          <p className="text-sm leading-6 text-muted">{copy.htmlHelp}</p>
          {htmlName ? (
            <button type="button" onClick={clearHtml} className="w-fit text-sm text-accent underline-offset-4 hover:underline">
              {copy.htmlRemove}: {htmlName}
            </button>
          ) : null}
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <label className="grid gap-2">
            <span className="text-sm font-medium">{copy.duration}</span>
            <input
              name="duration"
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              className="rounded-2xl border border-line bg-background px-4 py-3 outline-none focus:border-accent"
            />
            <span className="text-sm leading-6 text-muted">{copy.durationHelp}</span>
          </label>
          <label className="grid gap-2 sm:col-span-1">
            <span className="text-sm font-medium">{copy.times}</span>
            <textarea
              name="times"
              value={times}
              rows={5}
              onChange={(event) => setTimes(event.target.value)}
              placeholder={copy.timesPlaceholder}
              className="rounded-2xl border border-line bg-background px-4 py-3 outline-none focus:border-accent"
            />
            <span className="text-sm leading-6 text-muted">{copy.timesHelp}</span>
          </label>
        </div>

        <label className="grid gap-2">
          <span className="text-sm font-medium">{copy.music}</span>
          <textarea
            name="music"
            value={music}
            rows={3}
            onChange={(event) => setMusic(event.target.value)}
            placeholder={copy.musicPlaceholder}
            className="rounded-2xl border border-line bg-background px-4 py-3 outline-none focus:border-accent"
          />
          <span className="text-sm leading-6 text-muted">{copy.musicHelp}</span>
        </label>

        <fieldset className="grid gap-4 rounded-2xl border border-dashed border-line p-4">
          <legend className="px-2 text-sm font-medium">{copy.bridge}</legend>
          <p className="text-sm leading-6 text-muted">{copy.bridgeHelp}</p>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="grid gap-2">
              <span className="text-sm font-medium">{copy.apiKey}</span>
              <input
                type="password"
                autoComplete="off"
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                className="rounded-2xl border border-line bg-background px-4 py-3 outline-none focus:border-accent"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">{copy.baseUrl}</span>
              <input
                type="url"
                value={baseUrl}
                onChange={(event) => setBaseUrl(event.target.value)}
                placeholder={copy.basePlaceholder}
                className="rounded-2xl border border-line bg-background px-4 py-3 outline-none focus:border-accent"
              />
            </label>
            <label className="grid gap-2">
              <span className="text-sm font-medium">{copy.model}</span>
              <input
                value={model}
                onChange={(event) => setModel(event.target.value)}
                placeholder={copy.modelPlaceholder}
                className="rounded-2xl border border-line bg-background px-4 py-3 outline-none focus:border-accent"
              />
            </label>
          </div>
        </fieldset>

        <button
          type="submit"
          disabled={loading}
          className="rounded-full bg-accent px-6 py-3 font-medium text-accent-ink disabled:opacity-60"
        >
          {loading ? copy.working : copy.generate}
        </button>
        {error ? (
          <p role="alert" className="text-sm text-accent">
            {error}
          </p>
        ) : null}
      </form>

      {result ? (
        <section aria-live="polite" className="grid gap-8">
          <p className="text-sm text-muted">{bridgeLine(result, copy.bridgeNote, copy.templateNote)}</p>
          {result.vi.warnings.length || result.en.warnings.length ? (
            <div className="rounded-2xl border border-line bg-card px-4 py-3 text-sm leading-6">
              <p className="font-medium">{copy.warnings}</p>
              <ul className="mt-1 list-disc pl-5">
                {[...result.vi.warnings, ...result.en.warnings].map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <LanguageColumns
            title={copy.videoTitle}
            viLabel={copy.vietnamese}
            enLabel={copy.english}
            vi={result.vi.title}
            en={result.en.title}
            viMeta={`${result.vi.title.length}/100 ${copy.characters}`}
            enMeta={`${result.en.title.length}/100 ${copy.characters}`}
            id="title"
            copied={copied}
            copyLabel={copy.copy}
            copiedLabel={copy.copied}
            onCopy={copyText}
          />
          <LanguageColumns
            title={copy.description}
            viLabel={copy.vietnamese}
            enLabel={copy.english}
            vi={result.vi.description}
            en={result.en.description}
            viMeta={`${result.vi.description.length}/5000 ${copy.characters}`}
            enMeta={`${result.en.description.length}/5000 ${copy.characters}`}
            id="description"
            copied={copied}
            copyLabel={copy.copy}
            copiedLabel={copy.copied}
            onCopy={copyText}
          />
          <LanguageColumns
            title={copy.tags}
            viLabel={copy.vietnamese}
            enLabel={copy.english}
            vi={result.vi.tagsText}
            en={result.en.tagsText}
            viMeta={`${result.vi.tagsText.length}/500 ${copy.characters}`}
            enMeta={`${result.en.tagsText.length}/500 ${copy.characters}`}
            id="tags"
            copied={copied}
            copyLabel={copy.copy}
            copiedLabel={copy.copied}
            onCopy={copyText}
          />
          <details className="rounded-2xl border border-line bg-card px-4 py-3">
            <summary className="cursor-pointer font-medium">{copy.facts}</summary>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              {factEntries(result.vi).map(([name, value]) => (
                <div key={name}>
                  <dt className="text-muted">{name}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </details>
        </section>
      ) : null}
    </div>
  );
}

function bridgeLine(result: BilingualSuggestion, bridgeNote: string, templateNote: string) {
  const bridge = result.vi.bridge ?? result.en.bridge;
  return bridge ? `${bridgeNote}: ${bridge.provider} · ${bridge.model}` : templateNote;
}

function LanguageColumns({
  title,
  viLabel,
  enLabel,
  vi,
  en,
  viMeta,
  enMeta,
  id,
  copied,
  copyLabel,
  copiedLabel,
  onCopy,
}: {
  title: string;
  viLabel: string;
  enLabel: string;
  vi: string;
  en: string;
  viMeta: string;
  enMeta: string;
  id: string;
  copied: string;
  copyLabel: string;
  copiedLabel: string;
  onCopy: (id: string, value: string) => Promise<void>;
}) {
  return (
    <section className="grid gap-3">
      <h2 className="font-display text-2xl">{title}</h2>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <ResultBlock
          id={`${id}-vi`}
          label={viLabel}
          value={vi}
          meta={viMeta}
          copied={copied}
          copyLabel={copyLabel}
          copiedLabel={copiedLabel}
          onCopy={onCopy}
        />
        <ResultBlock
          id={`${id}-en`}
          label={enLabel}
          value={en}
          meta={enMeta}
          copied={copied}
          copyLabel={copyLabel}
          copiedLabel={copiedLabel}
          onCopy={onCopy}
        />
      </div>
    </section>
  );
}

function ResultBlock({
  id,
  label,
  value,
  meta,
  copied,
  copyLabel,
  copiedLabel,
  onCopy,
}: {
  id: string;
  label: string;
  value: string;
  meta?: string;
  copied: string;
  copyLabel: string;
  copiedLabel: string;
  onCopy: (id: string, value: string) => Promise<void>;
}) {
  return (
    <section className="rounded-3xl border border-line bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl">{label}</h3>
          {meta ? <p className="text-sm text-muted">{meta}</p> : null}
        </div>
        <button
          type="button"
          onClick={() => void onCopy(id, value)}
          className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-accent"
        >
          {copied === id ? copiedLabel : copyLabel}
        </button>
      </div>
      <pre className="mt-3 overflow-x-auto font-sans text-base leading-7 whitespace-pre-wrap">{value}</pre>
    </section>
  );
}

function factEntries(result: Suggestion): Array<[string, string]> {
  const product = result.product;
  return (
    [
      ["Tên", product.name],
      ["Hãng", product.brand],
      ["Series", product.series],
      ["Tỉ lệ", product.scale],
      ["Điêu khắc", product.sculptor],
      ["Sơn", product.painter],
      ["Giá", product.price],
      ["Phát hành", product.release],
    ] as Array<[string, string]>
  ).filter(([, value]) => value);
}
