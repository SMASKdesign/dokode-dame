// 「日本では使えるが、ほかの地域では決まりがちがう」成分の一覧。
// 2026年12月に調べた内容。ここに書くのは事実だけにして、体への良し悪しは書かない。
// 原文で確かめきれなかったものは unsure: true にして、画面に「要確認」と出す。
import type { Kind, RegionId } from "./regions.ts";

/** ban: 使えない / unlisted: 認可の一覧にない / limit: 量や使い道に決まり / label: 表示が必要 */
export type Status = "ban" | "unlisted" | "limit" | "label";

export interface Source {
  title: string;
  url: string;
}

export const SOURCES = {
  eu1333: {
    title: "EU 食品添加物規則 (EC) No 1333/2008",
    url: "https://eur-lex.europa.eu/eli/reg/2008/1333/oj",
  },
  eu2022_63: {
    title: "EU 規則 (EU) 2022/63（酸化チタン E171 の削除）",
    url: "https://eur-lex.europa.eu/eli/reg/2022/63/oj",
  },
  eu1169: {
    title: "EU 食品表示規則 (EU) No 1169/2011",
    url: "https://eur-lex.europa.eu/eli/reg/2011/1169/oj",
  },
  cfr74: {
    title: "アメリカ連邦規則 21 CFR 74 Subpart A（食品に使える認証着色料）",
    url: "https://www.ecfr.gov/current/title-21/chapter-I/subchapter-A/part-74/subpart-A",
  },
  fdaRed3: {
    title: "FDA: 赤色3号の認可取り消し（2025年1月）",
    url: "https://www.fda.gov/food/hfp-constituent-updates/fda-revoke-authorization-use-red-no-3-food-and-ingested-drugs",
  },
  ab418: {
    title: "カリフォルニア州法 AB 418（California Food Safety Act）",
    url: "https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202320240AB418",
  },
  sb25: {
    title: "テキサス州法 SB 25（食品の警告表示）",
    url: "https://capitol.texas.gov/BillLookup/History.aspx?LegSess=89R&Bill=SB25",
  },
  krLabel: {
    title: "韓国 食品等の表示基準（食品医薬品安全処）",
    url: "https://www.law.go.kr/행정규칙/식품등의표시기준",
  },
  eu1223: {
    title: "EU 化粧品規則 (EC) No 1223/2009",
    url: "https://eur-lex.europa.eu/eli/reg/2009/1223/oj",
  },
  eu2016_1198: {
    title: "EU 規則 (EU) 2016/1198（メチルイソチアゾリノン）",
    url: "https://eur-lex.europa.eu/eli/reg/2016/1198/oj",
  },
  eu358: {
    title: "EU 規則 (EU) No 358/2014（パラベン類）",
    url: "https://eur-lex.europa.eu/eli/reg/2014/358/oj",
  },
  eu2024_996: {
    title: "EU 規則 (EU) 2024/996（アルブチンなどの上限）",
    url: "https://eur-lex.europa.eu/eli/reg/2024/996/oj",
  },
  eu2024_1328: {
    title: "EU 規則 (EU) 2024/1328（環状シロキサン D4・D5・D6）",
    url: "https://eur-lex.europa.eu/eli/reg/2024/1328/oj",
  },
  eu2021_1902: {
    title: "EU 規則 (EU) 2021/1902（リリアールなどの禁止）",
    url: "https://eur-lex.europa.eu/eli/reg/2021/1902/oj",
  },
  hiAct104: {
    title: "ハワイ州法 Act 104（SB 2571、日焼け止め）",
    url: "https://www.capitol.hawaii.gov/sessions/session2018/bills/SB2571_CD1_.htm",
  },
  fdaHq: {
    title: "FDA: 市販の美白用品（ハイドロキノン）について",
    url: "https://www.fda.gov/drugs/drug-safety-communications/fda-works-protect-consumers-potentially-harmful-otc-skin-lightening-products",
  },
} satisfies Record<string, Source>;

export type SourceId = keyof typeof SOURCES;

export interface Finding {
  region: RegionId;
  status: Status;
  /** その地域での決まりを、事実だけで短く */
  text: string;
  /** 始まる日・始まった日（YYYY-MM-DD か YYYY） */
  from?: string;
  source: SourceId;
  /** 原文で確かめきれていない */
  unsure?: boolean;
}

export interface Rule {
  id: string;
  kind: Kind;
  /** 画面に出す名前 */
  name: string;
  /** 別名（英語名など） */
  aka?: string;
  group: string;
  /** そのまま探す言葉（大文字小文字は区別しない。空白はあってもなくてもよい） */
  words: string[];
  /** 言葉だけでは切り分けられないときの正規表現 */
  re?: string;
  /** Open Food Facts の添加物タグ（"e127" など） */
  tags?: string[];
  note?: string;
  in: Finding[];
}

const TX_WARN = "警告文の表示が必要（この日より後に作るラベルが対象）";
const EU_KIDS = "「子どもの活動や注意力に悪い影響が出ることがある」という趣旨の表示が必要";
const US_VOLUNTARY = "アメリカは国として、合成着色料からの自主的な切り替えを企業に呼びかけています（義務ではありません）。";

const tx = (): Finding => ({ region: "tx", status: "label", text: TX_WARN, from: "2027-01-01", source: "sb25" });
const euUnlisted = (): Finding => ({ region: "eu", status: "unlisted", text: "EUの食品添加物の認可リストにない", source: "eu1333" });
const usUnlisted = (): Finding => ({ region: "us", status: "unlisted", text: "食品に使える着色料のリストにない", source: "cfr74" });
const color = (kanji: string, n: number) => `${kanji}(?:色)?${n}(?:号)?(?![0-9])`;

const FOOD: Rule[] = [
  {
    id: "red3", kind: "food", name: "赤色3号", aka: "エリスロシン / Red 3 / E127", group: "着色料",
    words: ["エリスロシン"], re: color("赤", 3), tags: ["e127"],
    in: [
      { region: "us", status: "ban", text: "食品への使用の認可を取り消し", from: "2027-01-15", source: "fdaRed3" },
      { region: "ca", status: "ban", text: "これを含む食品の製造・販売が不可", from: "2027-01-01", source: "ab418" },
      tx(),
      { region: "eu", status: "limit", text: "使える食品がごく一部に限られる", source: "eu1333", unsure: true },
    ],
  },
  {
    id: "red2", kind: "food", name: "赤色2号", aka: "アマランス / E123", group: "着色料",
    words: ["アマランス"], re: color("赤", 2), tags: ["e123"],
    in: [
      usUnlisted(),
      { region: "eu", status: "limit", text: "使える食品がごく一部に限られる", source: "eu1333", unsure: true },
    ],
  },
  {
    id: "red40", kind: "food", name: "赤色40号", aka: "アルラレッドAC / Red 40 / E129", group: "着色料",
    words: ["アルラレッド"], re: color("赤", 40), tags: ["e129"], note: US_VOLUNTARY,
    in: [{ region: "eu", status: "label", text: EU_KIDS, source: "eu1333" }, tx()],
  },
  {
    id: "red102", kind: "food", name: "赤色102号", aka: "ニューコクシン / E124", group: "着色料",
    words: ["ニューコクシン"], re: color("赤", 102), tags: ["e124"],
    in: [usUnlisted(), { region: "eu", status: "label", text: EU_KIDS, source: "eu1333" }],
  },
  {
    id: "red104", kind: "food", name: "赤色104号", aka: "フロキシン", group: "着色料",
    words: ["フロキシン"], re: color("赤", 104),
    in: [euUnlisted(), usUnlisted()],
  },
  {
    id: "red105", kind: "food", name: "赤色105号", aka: "ローズベンガル", group: "着色料",
    words: ["ローズベンガル"], re: color("赤", 105),
    in: [euUnlisted(), usUnlisted()],
  },
  {
    id: "red106", kind: "food", name: "赤色106号", aka: "アシッドレッド", group: "着色料",
    words: ["アシッドレッド"], re: color("赤", 106),
    in: [euUnlisted(), usUnlisted()],
  },
  {
    id: "yellow4", kind: "food", name: "黄色4号", aka: "タートラジン / Yellow 5 / E102", group: "着色料",
    words: ["タートラジン"], re: color("黄", 4), tags: ["e102"], note: US_VOLUNTARY,
    in: [{ region: "eu", status: "label", text: EU_KIDS, source: "eu1333" }, tx()],
  },
  {
    id: "yellow5", kind: "food", name: "黄色5号", aka: "サンセットイエローFCF / Yellow 6 / E110", group: "着色料",
    words: ["サンセットイエロー"], re: color("黄", 5), tags: ["e110"], note: US_VOLUNTARY,
    in: [{ region: "eu", status: "label", text: EU_KIDS, source: "eu1333" }, tx()],
  },
  {
    id: "blue1", kind: "food", name: "青色1号", aka: "ブリリアントブルーFCF / Blue 1 / E133", group: "着色料",
    words: ["ブリリアントブルー"], re: color("青", 1), tags: ["e133"], note: US_VOLUNTARY,
    in: [tx()],
  },
  {
    id: "blue2", kind: "food", name: "青色2号", aka: "インジゴカルミン / Blue 2 / E132", group: "着色料",
    words: ["インジゴカルミン"], re: color("青", 2), tags: ["e132"], note: US_VOLUNTARY,
    in: [tx()],
  },
  {
    id: "green3", kind: "food", name: "緑色3号", aka: "ファストグリーンFCF / Green 3", group: "着色料",
    words: ["ファストグリーン"], re: color("緑", 3), tags: ["e143"], note: US_VOLUNTARY,
    in: [euUnlisted(), tx()],
  },
  {
    id: "tio2", kind: "food", name: "酸化チタン", aka: "二酸化チタン / E171", group: "着色料",
    words: ["酸化チタン"], tags: ["e171"],
    in: [
      { region: "eu", status: "ban", text: "食品添加物として使用不可", from: "2022", source: "eu2022_63" },
      tx(),
    ],
  },
  {
    id: "bromate", kind: "food", name: "臭素酸カリウム", group: "小麦粉の改良剤",
    words: ["臭素酸カリウム", "臭素酸K"], tags: ["e924", "e924a"],
    note: "パンでは、焼いたあとに残らない「加工助剤」として扱われ、表示されていないことがあります。",
    in: [
      euUnlisted(),
      { region: "ca", status: "ban", text: "これを含む食品の製造・販売が不可", from: "2027-01-01", source: "ab418" },
      tx(),
    ],
  },
  {
    id: "propylparaben-food", kind: "food", name: "パラオキシ安息香酸プロピル", aka: "プロピルパラベン / E216", group: "保存料",
    words: ["パラオキシ安息香酸プロピル", "プロピルパラベン"], tags: ["e216"],
    in: [
      { region: "eu", status: "ban", text: "食品添加物のリストから削除", from: "2006", source: "eu1333" },
      { region: "ca", status: "ban", text: "これを含む食品の製造・販売が不可", from: "2027-01-01", source: "ab418" },
      tx(),
    ],
  },
  {
    id: "bha", kind: "food", name: "BHA", aka: "ブチルヒドロキシアニソール / E320", group: "酸化防止剤",
    words: ["ブチルヒドロキシアニソール"], re: "(?<![A-Za-z])BHA(?![A-Za-z])", tags: ["e320"],
    in: [tx()],
  },
  {
    id: "bht", kind: "food", name: "BHT", aka: "ジブチルヒドロキシトルエン / E321", group: "酸化防止剤",
    words: ["ジブチルヒドロキシトルエン"], re: "(?<![A-Za-z])BHT(?![A-Za-z])", tags: ["e321"],
    in: [tx()],
  },
  {
    id: "monkfruit", kind: "food", name: "ラカンカ（羅漢果）", aka: "モンクフルーツ", group: "甘味料",
    words: ["ラカンカ", "羅漢果", "らかんか", "モグロシド"],
    in: [{
      region: "eu", status: "unlisted", source: "eu1333",
      text: "甘味料としては認可リストにない（2024年に、水で抽出した一種だけが「新規食品」として認可）",
    }],
  },
  {
    id: "caffeine", kind: "food", name: "カフェイン", group: "カフェイン",
    words: [], re: "(?<!ノン|デ)カフェイン(?!レス|ゼロ|フリー|0)",
    note: "量によって決まりが変わります。この表示だけでは量までは分かりません。",
    in: [
      { region: "eu", status: "label", text: "1Lあたり150mgをこえる飲み物は「高カフェイン」の表示が必要", source: "eu1169" },
      { region: "kr", status: "label", text: "1mLあたり0.15mg以上の飲み物は「高カフェイン含有」と総量の表示が必要", source: "krLabel" },
    ],
  },
  {
    id: "polyol", kind: "food", name: "糖アルコール", aka: "エリスリトール、マルチトール など", group: "甘味料",
    words: ["エリスリトール", "マルチトール", "ソルビトール", "ソルビット", "キシリトール", "マンニトール", "ラクチトール", "還元水あめ", "還元麦芽糖", "還元パラチノース"],
    tags: ["e968", "e965", "e420", "e967", "e421", "e966", "e953"],
    note: "量によって決まりが変わります。この表示だけでは量までは分かりません。",
    in: [{
      region: "eu", status: "label", source: "eu1169",
      text: "10%をこえて加えた食品は「とりすぎるとおなかがゆるくなることがある」という趣旨の表示が必要",
    }],
  },
  {
    id: "liquorice", kind: "food", name: "甘草（カンゾウ）", aka: "グリチルリチン", group: "甘味料",
    words: ["甘草", "カンゾウ", "かんぞう", "グリチルリチン"],
    note: "量によって決まりが変わります。この表示だけでは量までは分かりません。",
    in: [{ region: "eu", status: "label", text: "一定の量をこえると「甘草を含む」などの表示が必要", source: "eu1169" }],
  },
  {
    id: "sulphite", kind: "food", name: "亜硫酸塩", aka: "二酸化硫黄", group: "アレルギー表示",
    words: ["亜硫酸", "二酸化硫黄"], tags: ["e220", "e221", "e222", "e223", "e224", "e226", "e227", "e228"],
    in: [{ region: "eu", status: "label", text: "10mg/kgをこえるとアレルゲンとして、原材料名の中で目立たせた表示が必要", source: "eu1169" }],
  },
  {
    id: "celery", kind: "food", name: "セロリ", group: "アレルギー表示",
    words: ["セロリ"],
    in: [{ region: "eu", status: "label", text: "アレルゲンとして、原材料名の中で目立たせた表示が必要（日本では表示の対象外）", source: "eu1169" }],
  },
  {
    id: "mustard", kind: "food", name: "からし（マスタード）", group: "アレルギー表示",
    words: ["からし", "カラシ", "マスタード", "芥子"],
    in: [{ region: "eu", status: "label", text: "アレルゲンとして、原材料名の中で目立たせた表示が必要（日本では表示の対象外）", source: "eu1169" }],
  },
  {
    id: "lupin", kind: "food", name: "ルピナス（ルーピン）", group: "アレルギー表示",
    words: ["ルピナス", "ルーピン"],
    in: [{ region: "eu", status: "label", text: "アレルゲンとして、原材料名の中で目立たせた表示が必要（日本では表示の対象外）", source: "eu1169" }],
  },
];

const COSME: Rule[] = [
  {
    id: "mit", kind: "cosme", name: "メチルイソチアゾリノン", aka: "Methylisothiazolinone", group: "防腐剤",
    words: ["メチルイソチアゾリノン", "Methylisothiazolinone"],
    in: [{
      region: "eu", status: "ban", from: "2017-02-12", source: "eu2016_1198",
      text: "洗い流さない化粧品には使用不可（洗い流すものにも濃度の上限あり）",
    }],
  },
  {
    id: "isoparabens", kind: "cosme", name: "イソブチルパラベン・イソプロピルパラベン", aka: "Isobutylparaben / Isopropylparaben", group: "防腐剤",
    words: ["イソブチルパラベン", "イソプロピルパラベン", "Isobutylparaben", "Isopropylparaben"],
    in: [{ region: "eu", status: "ban", text: "化粧品に使用不可", from: "2014", source: "eu358" }],
  },
  {
    id: "siloxane", kind: "cosme", name: "環状シリコーン（D4・D5・D6）", aka: "シクロペンタシロキサン など", group: "シリコーン",
    words: ["シクロペンタシロキサン", "シクロヘキサシロキサン", "シクロテトラシロキサン", "シクロメチコン", "Cyclopentasiloxane", "Cyclohexasiloxane", "Cyclotetrasiloxane", "Cyclomethicone"],
    in: [{
      region: "eu", status: "limit", from: "2027-06-06", source: "eu2024_1328",
      text: "洗い流さない化粧品でも、0.1%以上入ったものは販売不可になる",
    }],
  },
  {
    id: "oxybenzone", kind: "cosme", name: "オキシベンゾン-3", aka: "Oxybenzone / Benzophenone-3", group: "紫外線吸収剤",
    words: ["Oxybenzone", "Benzophenone-3"], re: "オキシベンゾン[-‐−ー]?3|オキシベンゾン(?![-‐−ー]?[0-9])",
    in: [{
      region: "hi", status: "ban", from: "2021-01-01", source: "hiAct104",
      text: "これを含む日焼け止めは販売不可（処方されたものを除く）",
    }],
  },
  {
    id: "octinoxate", kind: "cosme", name: "メトキシケイヒ酸エチルヘキシル", aka: "Octinoxate / Ethylhexyl Methoxycinnamate", group: "紫外線吸収剤",
    words: ["メトキシケイヒ酸エチルヘキシル", "メトキシケイヒ酸オクチル", "メトキシケイ皮酸エチルヘキシル", "パラメトキシケイ皮酸2-エチルヘキシル", "Ethylhexyl Methoxycinnamate", "Octinoxate", "Octyl Methoxycinnamate"],
    in: [{
      region: "hi", status: "ban", from: "2021-01-01", source: "hiAct104",
      text: "これを含む日焼け止めは販売不可（処方されたものを除く）",
    }],
  },
  {
    id: "arbutin", kind: "cosme", name: "アルブチン", aka: "α-アルブチン / Arbutin", group: "美白成分",
    words: ["アルブチン", "Arbutin"],
    in: [{
      region: "eu", status: "limit", from: "2025", source: "eu2024_996",
      text: "濃度に上限あり（α-アルブチンは顔用クリーム2%・ボディ用0.5%まで、アルブチンは顔用クリーム7%まで）",
    }],
  },
  {
    id: "hydroquinone", kind: "cosme", name: "ハイドロキノン", aka: "Hydroquinone", group: "美白成分",
    words: ["ハイドロキノン", "ヒドロキノン", "Hydroquinone"],
    in: [
      { region: "eu", status: "ban", text: "化粧品に使用不可（プロ用のつけ爪用品を除く）", source: "eu1223" },
      { region: "us", status: "ban", text: "処方なしでの販売は不可", from: "2020-09-23", source: "fdaHq" },
    ],
  },
  {
    id: "lilial", kind: "cosme", name: "リリアール", aka: "ブチルフェニルメチルプロピオナール / Butylphenyl Methylpropional", group: "香料",
    words: ["ブチルフェニルメチルプロピオナール", "リリアール", "Butylphenyl Methylpropional", "Lilial"],
    in: [{ region: "eu", status: "ban", text: "化粧品に使用不可", from: "2022-03-01", source: "eu2021_1902" }],
  },
];

export const RULES: Rule[] = [...FOOD, ...COSME];

/** 食品の「一括名」。中にどの物質が入っているかは表示から分からない。 */
export const BLANKET_NAMES = [
  "イーストフード", "ガムベース", "かんすい", "酵素", "光沢剤", "香料", "酸味料",
  "軟化剤", "調味料", "凝固剤", "苦味料", "乳化剤", "pH調整剤", "膨張剤", "膨脹剤", "ベーキングパウダー",
];
