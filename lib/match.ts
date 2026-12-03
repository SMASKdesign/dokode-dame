// 成分表示の文章を、決まりの一覧（rules.ts）に当てる。
import { ALL_REGIONS, REGIONS_BY_KIND, type Kind, type RegionId } from "./regions.ts";
import { BLANKET_NAMES, RULES, type Rule, type Status } from "./rules.ts";

export interface Hit {
  rule: Rule;
  /** normalize() した文章の中での位置 [始まり, 終わり) */
  ranges: [number, number][];
  /** 文章には無いが、データベースの添加物タグで見つかった */
  byTag: boolean;
}

/** 地図と表に出す、地域ごとの結果。off はこの種類では調べていない地域。 */
export type RegionState = "ban" | "warn" | "ok" | "off";

export interface Segment {
  text: string;
  ruleId?: string;
}

/** 全角英数や半角カナをそろえる。画面に出す文章も、探すときの文章もこれを通したものにする。 */
export function normalize(input: string): string {
  return input.normalize("NFKC").replace(/\r\n?/g, "\n").trim();
}

function escape(word: string): string {
  return word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*");
}

const PATTERNS = new Map<string, RegExp>(
  RULES.map((rule) => {
    // 長い言葉を先に試して、短い言葉に途中で取られないようにする。
    const words = rule.words.toSorted((a, b) => b.length - a.length).map(escape);
    const parts = rule.re ? [rule.re, ...words] : words;
    return [rule.id, new RegExp(parts.join("|"), "giu")];
  }),
);

export function match(text: string, kind: Kind, tags: readonly string[] = []): Hit[] {
  const tagSet = new Set(tags.map((tag) => tag.replace(/^[a-z]{2}:/, "").toLowerCase()));
  const hits: Hit[] = [];
  for (const rule of RULES) {
    if (rule.kind !== kind) continue;
    const ranges: [number, number][] = [];
    for (const found of text.matchAll(PATTERNS.get(rule.id)!)) {
      if (found[0].length > 0) ranges.push([found.index, found.index + found[0].length]);
    }
    const byTag = ranges.length === 0 && (rule.tags?.some((tag) => tagSet.has(tag)) ?? false);
    if (ranges.length > 0 || byTag) hits.push({ rule, ranges, byTag });
  }
  return hits;
}

const WEIGHT: Record<Status, number> = { ban: 3, unlisted: 3, limit: 1, label: 1 };

export function regionStates(hits: readonly Hit[], kind: Kind): Record<RegionId, RegionState> {
  const states = Object.fromEntries(ALL_REGIONS.map((id) => [id, "off"])) as Record<RegionId, RegionState>;
  for (const id of REGIONS_BY_KIND[kind]) states[id] = "ok";
  for (const { rule } of hits) {
    for (const finding of rule.in) {
      if (states[finding.region] === "off") continue;
      if (WEIGHT[finding.status] === 3) states[finding.region] = "ban";
      else if (states[finding.region] === "ok") states[finding.region] = "warn";
    }
  }
  return states;
}

/**
 * その地域の判定を決めている決まりが、どれもまだ始まっていないとき、いちばん早く始まる日を返す。
 * （例：カリフォルニア州の赤色3号は 2027-01-01 から。それまでは今の中身のまま売れる）
 */
export function regionStarts(hits: readonly Hit[], kind: Kind, today: string): Partial<Record<RegionId, string>> {
  const states = regionStates(hits, kind);
  const starts: Partial<Record<RegionId, string>> = {};
  for (const id of REGIONS_BY_KIND[kind]) {
    if (states[id] !== "ban" && states[id] !== "warn") continue;
    const weight = states[id] === "ban" ? 3 : 1;
    const dates = hits
      .flatMap((hit) => hit.rule.in)
      .filter((finding) => finding.region === id && WEIGHT[finding.status] === weight)
      .map((finding) => finding.from);
    // 日付のない決まりや、年だけの決まりは「もう始まっている」として扱う。
    if (dates.every((from) => from !== undefined && from.length === 10 && from > today)) {
      starts[id] = (dates as string[]).toSorted()[0];
    }
  }
  return starts;
}

/** 文章を、当たった所とそれ以外に切り分ける。重なったら先に始まる方を残す。 */
export function segments(text: string, hits: readonly Hit[]): Segment[] {
  const marks = hits
    .flatMap((hit) => hit.ranges.map(([start, end]) => ({ start, end, ruleId: hit.rule.id })))
    .toSorted((a, b) => a.start - b.start || b.end - a.end);
  const out: Segment[] = [];
  let at = 0;
  for (const mark of marks) {
    if (mark.start < at) continue;
    if (mark.start > at) out.push({ text: text.slice(at, mark.start) });
    out.push({ text: text.slice(mark.start, mark.end), ruleId: mark.ruleId });
    at = mark.end;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/** 食品の表示にある「一括名」。中身が分からないので、判定できなかった所として画面に出す。 */
export function blanketNames(text: string): string[] {
  const lower = text.toLowerCase();
  const found = BLANKET_NAMES.filter((name) => lower.includes(name.toLowerCase()));
  // 「膨張剤」と「膨脹剤」は同じものなので片方だけ出す。
  return found.filter((name) => !(name === "膨脹剤" && found.includes("膨張剤")));
}

const DAY = new Intl.DateTimeFormat("ja-JP", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
const YEAR = new Intl.DateTimeFormat("ja-JP", { year: "numeric", timeZone: "UTC" });

/** "2027-01-01" → "2027年1月1日"、"2022" → "2022年" */
export function formatDate(from: string): string {
  const [year, month, day] = from.split("-").map(Number);
  if (!month || !day) return YEAR.format(Date.UTC(year, 0, 1));
  return DAY.format(Date.UTC(year, month - 1, day));
}
