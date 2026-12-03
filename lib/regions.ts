export type Kind = "food" | "cosme";
export type RegionId = "eu" | "us" | "ca" | "tx" | "hi" | "kr";

export interface Region {
  id: RegionId;
  name: string;
  /** その地域について、いつも添えておく断り書き */
  note?: string;
}

export const REGIONS: Record<RegionId, Region> = {
  eu: { id: "eu", name: "EU" },
  us: { id: "us", name: "アメリカ（国全体）" },
  ca: { id: "ca", name: "カリフォルニア州" },
  tx: {
    id: "tx",
    name: "テキサス州",
    note: "この決まりは裁判で差し止めが争われているという報道があります（未確認）。",
  },
  hi: { id: "hi", name: "ハワイ州" },
  kr: { id: "kr", name: "韓国" },
};

/** この試作で、種類ごとに調べてある地域。並び順は画面の表の順。 */
export const REGIONS_BY_KIND: Record<Kind, RegionId[]> = {
  food: ["eu", "us", "ca", "tx", "kr"],
  cosme: ["eu", "us", "hi"],
};

export const ALL_REGIONS: RegionId[] = ["eu", "us", "ca", "tx", "hi", "kr"];

export const KIND_LABEL: Record<Kind, string> = { food: "食品", cosme: "化粧品" };
