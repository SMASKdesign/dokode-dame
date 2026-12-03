import { test } from "node:test";
import assert from "node:assert/strict";
import { blanketNames, formatDate, match, normalize, regionStarts, regionStates, segments } from "../lib/match.ts";
import { RULES, SOURCES } from "../lib/rules.ts";

const ids = (text: string, kind: "food" | "cosme" = "food", tags: string[] = []) =>
  match(normalize(text), kind, tags).map((hit) => hit.rule.id);

test("着色料は、略した書き方でも全角でも拾う", () => {
  assert.deepEqual(ids("着色料（赤３、赤106、青1）"), ["red3", "red106", "blue1"]);
  assert.deepEqual(ids("赤色3号、黄色４号、食用緑色3号"), ["red3", "yellow4", "green3"]);
});

test("番号の一部が同じだけの着色料は取りちがえない", () => {
  assert.deepEqual(ids("着色料（赤102、赤40）"), ["red40", "red102"]);
  assert.deepEqual(ids("着色料(黄5)"), ["yellow5"]);
  assert.deepEqual(ids("赤30"), []);
});

test("カフェインレスやノンカフェインは、カフェインとして数えない", () => {
  assert.deepEqual(ids("カフェインレスコーヒー"), []);
  assert.deepEqual(ids("ノンカフェイン"), []);
  assert.deepEqual(ids("砂糖、カフェイン、香料"), ["caffeine"]);
});

test("二酸化チタンも酸化チタンも同じ決まりに当たる", () => {
  assert.deepEqual(ids("着色料（二酸化チタン）"), ["tio2"]);
  assert.deepEqual(ids("酸化チタン"), ["tio2"]);
});

test("食品の決まりは化粧品に当てない。逆も同じ", () => {
  assert.deepEqual(ids("酸化チタン、BHT", "cosme"), []);
  assert.deepEqual(ids("メチルイソチアゾリノン"), []);
});

test("化粧品は日本語名でも英語の INCI 名でも拾う", () => {
  assert.deepEqual(ids("水、シクロペンタシロキサン、メトキシケイヒ酸エチルヘキシル", "cosme"), ["siloxane", "octinoxate"]);
  assert.deepEqual(ids("AQUA, ETHYLHEXYL  METHOXYCINNAMATE, BHT", "cosme"), ["octinoxate"]);
  assert.deepEqual(ids("オキシベンゾン-3", "cosme"), ["oxybenzone"]);
  assert.deepEqual(ids("オキシベンゾン-4", "cosme"), []);
});

test("BHA は英単語の途中では拾わない", () => {
  assert.deepEqual(ids("酸化防止剤（BHA）"), ["bha"]);
  assert.deepEqual(ids("ABHAY"), []);
});

test("文章に無くても、データベースの添加物タグで見つける", () => {
  const hits = match("", "food", ["en:e171", "en:e330"]);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].rule.id, "tio2");
  assert.equal(hits[0].byTag, true);
});

test("実在の商品（ラカントS）の表示で、EU の決まりに当たる", () => {
  const text = normalize("エリスリトール（中国製造）、ラカンカエキス／甘味料（ラカンカ抽出物）");
  const hits = match(text, "food");
  assert.deepEqual(hits.map((hit) => hit.rule.id), ["monkfruit", "polyol"]);
  const states = regionStates(hits, "food");
  assert.equal(states.eu, "ban");
  assert.equal(states.us, "ok");
  assert.equal(states.hi, "off");
});

test("表示だけの決まりは warn、使えない決まりがあれば ban が勝つ", () => {
  assert.equal(regionStates(match("青1", "food"), "food").tx, "warn");
  assert.equal(regionStates(match("青1、赤3", "food"), "food").ca, "ban");
  assert.equal(regionStates([], "cosme").tx, "off");
});

test("まだ始まっていない決まりだけで決まる地域は、始まる日を返す", () => {
  const hits = match("着色料（赤3、赤106）", "food");
  const before = regionStarts(hits, "food", "2026-12-04");
  assert.equal(before.ca, "2027-01-01"); // 赤3 だけが理由
  assert.equal(before.tx, "2027-01-01");
  assert.equal(before.us, undefined); // 赤106 は今もリストにない
  assert.equal(before.eu, undefined);
  const after = regionStarts(hits, "food", "2027-02-01");
  assert.deepEqual(after, {});
  assert.equal(regionStarts(match("赤3", "food"), "food", "2026-12-04").us, "2027-01-15");
});

test("切り分けた文章をつなぐと、元の文章に戻る", () => {
  const text = normalize("砂糖、着色料（赤３、酸化チタン）、甘草、香料");
  const parts = segments(text, match(text, "food"));
  assert.equal(parts.map((part) => part.text).join(""), text);
  assert.deepEqual(parts.filter((part) => part.ruleId).map((part) => part.text), ["赤3", "酸化チタン", "甘草"]);
});

test("一括名は、判定できない所として拾う", () => {
  assert.deepEqual(blanketNames("小麦粉、乳化剤、膨脹剤、膨張剤、香料"), ["香料", "乳化剤", "膨張剤"]);
});

test("日付の書き方", () => {
  assert.equal(formatDate("2027-01-01"), "2027年1月1日");
  assert.equal(formatDate("2022"), "2022年");
});

test("どの決まりにも、出どころと地域が入っている", () => {
  for (const rule of RULES) {
    assert.ok(rule.in.length > 0, rule.id);
    for (const finding of rule.in) assert.ok(SOURCES[finding.source].url.startsWith("https://"), rule.id);
  }
  assert.equal(new Set(RULES.map((rule) => rule.id)).size, RULES.length);
});
