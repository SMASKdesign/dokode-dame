"use client";

import dynamic from "next/dynamic";
import { useId, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { blanketNames, formatDate, match, normalize, regionStarts, regionStates, segments, type RegionState } from "@/lib/match.ts";
import { KIND_LABEL, REGIONS, REGIONS_BY_KIND, type Kind, type RegionId } from "@/lib/regions.ts";
import { SOURCES, type Status } from "@/lib/rules.ts";
import type { ProductResponse } from "./api/product/[code]/route.ts";
import { WorldMap } from "./WorldMap.tsx";
import styles from "./checker.module.css";

const Scanner = dynamic(() => import("./Scanner.tsx"), { ssr: false });

interface Result {
  run: number;
  kind: Kind;
  name: string;
  text: string;
  tags: string[];
  /** 調べた日（YYYY-MM-DD）。これから始まる決まりかどうかを見分ける。 */
  today: string;
  /** 商品データベースのページ。貼った文章や例文のときは無い。 */
  url?: string;
}

type Demo = { label: string; code: string } | { label: string; text: string };

// 「実在の商品」は公開データベースにある登録そのまま。「例文」は動きを見るための作り物で、商品ではない。
const DEMOS: Record<Kind, Demo[]> = {
  food: [
    { label: "ラカントS", code: "4973512279683" },
    { label: "モンスターエナジー", code: "4897036690017" },
    { label: "例文：色つきシロップ", text: "砂糖（国内製造）、水あめ、食塩／酸味料、香料、着色料（赤3、赤106、青1）、甘味料（ソルビトール）、酸化防止剤（BHT）" },
  ],
  cosme: [
    { label: "3CE Velvet Lip Tint", code: "6902395979012" },
    { label: "例文：日焼け止め", text: "水、シクロペンタシロキサン、メトキシケイヒ酸エチルヘキシル、エタノール、オキシベンゾン-3、BG、酸化亜鉛、フェノキシエタノール、香料" },
    { label: "例文：美白クリーム", text: "水、グリセリン、α-アルブチン、ハイドロキノン、スクワラン、メチルイソチアゾリノン、イソブチルパラベン" },
  ],
};

const VERDICT: Record<RegionState, { glyph: string; text: string }> = {
  ban: { glyph: "✕", text: "使えない成分あり" },
  warn: { glyph: "△", text: "表示・量の決まりあり" },
  ok: { glyph: "○", text: "当たりなし" },
  off: { glyph: "", text: "" },
};

const STATUS_LABEL: Record<Status, string> = {
  ban: "✕ 使えない",
  unlisted: "✕ 認可の一覧にない",
  limit: "△ 量・使い道に決まり",
  label: "△ 表示が必要",
};

const ERRORS: Record<string, string> = {
  bad_code: "バーコードの番号は、8〜14けたの数字で入れてください。",
  not_found: "この番号の商品は、データベースに登録がありませんでした。パッケージの成分表示を、下の欄に貼って調べられます。",
  upstream: "商品データベースにつながりませんでした。少し待ってから、もう一度お試しください。",
};

function headline(kind: Kind, states: Record<RegionId, RegionState>, starts: Partial<Record<RegionId, string>>): string {
  const regions = REGIONS_BY_KIND[kind];
  const names = (ids: RegionId[]) => ids.map((id) => REGIONS[id].name).join("・");
  const banned = regions.filter((id) => states[id] === "ban");
  const now = names(banned.filter((id) => !starts[id]));
  const later = names(banned.filter((id) => starts[id]));
  const warned = names(regions.filter((id) => states[id] === "warn"));
  if (now) return `${now}では、使えない成分が入っています。${later ? `${later}でも、これから使えなくなります。` : ""}`;
  if (later) return `${later}で、これから使えなくなる成分が入っています。`;
  if (warned) return `使えない成分はなし。${warned}に、表示や量の決まりがあります。`;
  return `調べた${regions.length}つの地域の決まりには、当たりませんでした。`;
}

/** 端末の暦での今日（YYYY-MM-DD） */
function todayLocal(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function Checker({ land }: { land: ReactNode }) {
  const [kind, setKind] = useState<Kind>("food");
  const [code, setCode] = useState("");
  const [pasted, setPasted] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ where: "code" | "text"; message: string } | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [scanning, setScanning] = useState(false);
  const requestRef = useRef<AbortController | null>(null);
  const viewRef = useRef<HTMLElement>(null);
  const runRef = useRef(0);
  const id = useId();

  const hits = result ? match(result.text, result.kind, result.tags) : [];
  const states = result ? regionStates(hits, result.kind) : null;
  const starts = result ? regionStarts(hits, result.kind, result.today) : {};
  const shownKind = result?.kind ?? kind;
  const rows = REGIONS_BY_KIND[shownKind];
  const parts = result ? segments(result.text, hits) : [];
  const blankets = result?.kind === "food" ? blanketNames(result.text) : [];
  const tagOnly = hits.filter((hit) => hit.byTag);
  const regionNotes = rows.filter((region) => REGIONS[region].note && hits.some((hit) => hit.rule.in.some((finding) => finding.region === region)));

  function show(next: Omit<Result, "run" | "today">) {
    runRef.current += 1;
    setResult({ ...next, run: runRef.current, today: todayLocal() });
    setError(null);
    requestAnimationFrame(() => {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      viewRef.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
    });
  }

  async function lookup(raw: string) {
    const digits = raw.replace(/[\s-]/g, "");
    if (!/^\d{8,14}$/.test(digits)) {
      setError({ where: "code", message: ERRORS.bad_code });
      codeRef.current?.focus();
      return;
    }
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/product/${digits}`, { signal: controller.signal });
      const data = (await response.json()) as ProductResponse | { error: string };
      if ("error" in data) {
        setError({ where: "code", message: ERRORS[data.error] ?? ERRORS.upstream });
        return;
      }
      const text = normalize(data.text);
      if (!text && data.tags.length === 0) {
        setError({ where: "code", message: `「${data.name || digits}」は見つかりましたが、成分表示が登録されていませんでした。パッケージの成分表示を、下の欄に貼って調べられます。` });
        return;
      }
      setKind(data.kind);
      show({ kind: data.kind, name: data.name || `番号 ${digits}`, text, tags: data.tags, url: data.url });
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") return;
      setError({ where: "code", message: ERRORS.upstream });
    } finally {
      if (requestRef.current === controller) setBusy(false);
    }
  }

  function check(raw: string, name: string) {
    const text = normalize(raw);
    if (!text) {
      setError({ where: "text", message: "成分表示の文章を貼ってから、もう一度押してください。" });
      textRef.current?.focus();
      return;
    }
    requestRef.current?.abort();
    setBusy(false);
    show({ kind, name, text, tags: [] });
  }

  function submitCode(event: FormEvent) {
    event.preventDefault();
    void lookup(code);
  }

  function submitText(event: FormEvent) {
    event.preventDefault();
    check(pasted, `貼りつけた成分表示（${KIND_LABEL[kind]}）`);
  }

  function runDemo(demo: Demo) {
    if ("code" in demo) {
      setCode(demo.code);
      void lookup(demo.code);
    } else {
      setPasted(demo.text);
      check(demo.text, demo.label);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.stage}>
        <section className={styles.entry} aria-labelledby={`${id}-title`}>
          <h1 id={`${id}-title`} className={styles.title}>
            どこで
            <br />
            ダメ？
          </h1>
          <p className={styles.lead}>
            日本で売っている食品や化粧品を、海外の決まりに当ててみる道具です。バーコードか成分表示から、地域ごとに決まりがちがう成分を探します。
          </p>

          <fieldset className={styles.kinds}>
            <legend className={styles.label}>調べるもの</legend>
            {(["food", "cosme"] as const).map((value) => (
              <label key={value} className={styles.kind}>
                <input type="radio" name={`${id}-kind`} value={value} checked={kind === value} onChange={() => setKind(value)} />
                <span>{KIND_LABEL[value]}</span>
              </label>
            ))}
          </fieldset>

          <div className={styles.demos}>
            <p className={styles.label} id={`${id}-demo`}>
              ためしに押してみる
            </p>
            <ul className={styles.demoList} aria-labelledby={`${id}-demo`}>
              {DEMOS[kind].map((demo) => (
                <li key={demo.label}>
                  <button className={styles.chip} type="button" onClick={() => runDemo(demo)}>
                    {demo.label}
                    <small>{"code" in demo ? "実在の商品" : "作った文章"}</small>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <form className={styles.form} onSubmit={submitCode} noValidate>
            <label className={styles.label} htmlFor={`${id}-code`}>
              バーコードの番号
            </label>
            <div className={styles.row}>
              <input
                id={`${id}-code`}
                ref={codeRef}
                name="code"
                className={styles.input}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder="例：4973512279683…"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                aria-invalid={error?.where === "code" || undefined}
                aria-describedby={error?.where === "code" ? `${id}-code-error` : undefined}
              />
              <button className={styles.button} type="submit">
                {busy ? "調べています…" : "調べる"}
              </button>
            </div>
            <p id={`${id}-code-error`} className={styles.error} role="alert">
              {error?.where === "code" ? error.message : ""}
            </p>
            <button className={styles.ghostButton} type="button" onClick={() => setScanning(true)}>
              カメラで読む
            </button>
          </form>

          <form className={styles.form} onSubmit={submitText} noValidate>
            <label className={styles.label} htmlFor={`${id}-text`}>
              または、成分表示を貼る
            </label>
            <textarea
              id={`${id}-text`}
              ref={textRef}
              name="ingredients"
              autoComplete="off"
              className={styles.textarea}
              rows={4}
              spellCheck={false}
              autoCorrect="off"
              placeholder={kind === "food" ? "例：砂糖、水あめ／着色料（赤3、青1）、香料…" : "例：水、グリセリン、シクロペンタシロキサン、香料…"}
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
              aria-invalid={error?.where === "text" || undefined}
              aria-describedby={error?.where === "text" ? `${id}-text-error` : undefined}
            />
            <p id={`${id}-text-error`} className={styles.error} role="alert">
              {error?.where === "text" ? error.message : ""}
            </p>
            <button className={styles.button} type="submit">
              この文章で調べる
            </button>
          </form>

        </section>

        <section className={styles.view} ref={viewRef} aria-label="調べた結果" aria-busy={busy} key={result?.run ?? 0}>
          <p className={styles.headline} role="status">
            {result && states ? headline(result.kind, states, starts) : ""}
          </p>
          <div className={styles.mapBox}>
            <WorldMap land={land} states={states} />
          </div>

          <div className={styles.board}>
            <table className={styles.table} role="table" aria-labelledby={`${id}-board`}>
              <caption className={styles.caption} id={`${id}-board`}>
                <span>日本発　各地の決まり</span>
                <span className={styles.item}>{busy ? "商品データベースに問い合わせ中…" : result ? result.name : `${KIND_LABEL[shownKind]}　入力待ち`}</span>
              </caption>
              <thead role="rowgroup">
                <tr role="row">
                  <th scope="col" role="columnheader">行き先</th>
                  <th scope="col" role="columnheader">判定</th>
                  <th scope="col" role="columnheader">当たった成分</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                {rows.map((region, row) => {
                  const state = states?.[region] ?? "off";
                  const here = hits.filter((hit) => hit.rule.in.some((finding) => finding.region === region));
                  return (
                    <tr key={region} role="row" data-state={state} style={{ "--row": row } as CSSProperties}>
                      <th scope="row" role="rowheader">{REGIONS[region].name}</th>
                      <td className={styles.verdict} role="cell">
                        {state === "off" ? (
                          <span aria-hidden="true">―</span>
                        ) : (
                          <>
                            <span className={styles.pill}>
                              <span className={styles.glyph} aria-hidden="true">
                                {VERDICT[state].glyph}
                              </span>
                              {VERDICT[state].text}
                            </span>
                            {starts[region] ? <span className={styles.since}>{formatDate(starts[region])}から</span> : null}
                          </>
                        )}
                      </td>
                      <td className={styles.causes} role="cell">
                        {here.length > 0 ? (
                          here.map((hit, index) => (
                            <span key={hit.rule.id}>
                              {index > 0 ? "、" : ""}
                              <a href={`#rule-${hit.rule.id}`}>{hit.rule.name}</a>
                            </span>
                          ))
                        ) : (
                          <span aria-hidden="true">―</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className={styles.legend}>
            <span>✕ 使えない成分あり</span>
            <span>△ 表示・量の決まりあり</span>
            <span>○ 当たりなし</span>
          </p>
        </section>
      </div>

      {result ? (
        <section className={styles.details} aria-labelledby={`${id}-details`}>
          <div className={styles.labelCard}>
            <h2 className={styles.cardTitle}>読み取った成分表示</h2>
            <p className={styles.itemName}>{result.name}</p>
            {result.text ? (
              <p className={styles.ingredients}>
                {parts.map((part, index) =>
                  part.ruleId ? (
                    <mark key={index}>
                      <a href={`#rule-${part.ruleId}`}>{part.text}</a>
                    </mark>
                  ) : (
                    part.text
                  ),
                )}
              </p>
            ) : (
              <p className={styles.small}>成分表示の文章は登録されていませんでした。添加物の記録だけで調べています。</p>
            )}
            {tagOnly.length > 0 ? (
              <p className={styles.small}>
                文章には見当たりませんが、データベースの添加物の記録にあったもの：{tagOnly.map((hit) => hit.rule.name).join("、")}
              </p>
            ) : null}
            {blankets.length > 0 ? (
              <p className={styles.small}>
                {blankets.join("・")}は、中に何が入っているかを書かなくてよい「まとめ名」です。中身が分からないので、判定していません。
              </p>
            ) : null}
            {result.url ? (
              <p className={styles.small}>
                出どころ：
                <a href={result.url} target="_blank" rel="noreferrer">
                  {result.kind === "food" ? "Open Food Facts" : "Open Beauty Facts"} の登録
                </a>
                （利用者が登録したデータで、パッケージと違うことがあります）
              </p>
            ) : null}
          </div>

          <div className={styles.findings}>
            <h2 id={`${id}-details`} className={styles.cardTitle}>
              当たった成分と、その決まり
            </h2>
            {hits.length === 0 ? (
              <p className={styles.none}>
                この表示からは、この道具が知っている決まりに当たる成分は見つかりませんでした。表示されない成分や、ここに載せていない決まりまでは分かりません。
              </p>
            ) : (
              <ul className={styles.ruleList}>
                {hits.map((hit) => (
                  <li key={hit.rule.id} id={`rule-${hit.rule.id}`} className={styles.rule}>
                    <h3 className={styles.ruleName}>{hit.rule.name}</h3>
                    <p className={styles.ruleMeta}>
                      {hit.rule.group}
                      {hit.rule.aka ? `｜${hit.rule.aka}` : ""}
                    </p>
                    <ul className={styles.findingList}>
                      {hit.rule.in
                        .filter((finding) => rows.includes(finding.region))
                        .map((finding) => (
                          <li key={finding.region} className={styles.finding}>
                            <span className={styles.where}>{REGIONS[finding.region].name}</span>
                            <span className={styles.status} data-status={finding.status}>
                              {STATUS_LABEL[finding.status]}
                            </span>
                            <span className={styles.what}>
                              {finding.text}
                              {finding.from ? `（${formatDate(finding.from)}から）` : ""}
                              {finding.unsure ? <strong className={styles.unsure}>要確認</strong> : null}
                            </span>
                            <a className={styles.source} href={SOURCES[finding.source].url} target="_blank" rel="noreferrer">
                              {SOURCES[finding.source].title}
                            </a>
                          </li>
                        ))}
                    </ul>
                    {hit.rule.note ? <p className={styles.small}>{hit.rule.note}</p> : null}
                  </li>
                ))}
              </ul>
            )}
            {regionNotes.map((region) => (
              <p key={region} className={styles.small}>
                ※ {REGIONS[region].name}：{REGIONS[region].note}
              </p>
            ))}
          </div>
        </section>
      ) : null}

      {scanning ? (
        <Scanner
          onClose={() => setScanning(false)}
          onCode={(scanned) => {
            setCode(scanned);
            void lookup(scanned);
          }}
        />
      ) : null}
    </main>
  );
}
