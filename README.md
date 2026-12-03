# どこでダメ？

日本で売っている食品や化粧品を、海外の決まりに当ててみる試作です。
バーコードか成分表示から、地域ごとに決まりがちがう成分を探して、世界地図と掲示板に ✕・△・○ で出します。

動いているもの: https://dokode-dame.vercel.app （検索には出さない設定）

![画面](docs/screen-desktop.jpg)

## できること

- バーコードの番号（またはカメラ）で商品を引く。食品は Open Food Facts、化粧品は Open Beauty Facts を使います（無料・登録なし）。
- パッケージの成分表示を貼って調べる。
- 当たった成分ごとに、地域・決まりの中身・始まる日・出どころのリンクを出す。

対象の地域は、食品が EU・アメリカ・カリフォルニア州・テキサス州・韓国、化粧品が EU・アメリカ・ハワイ州です。

## 言えること、言えないこと

- 見ているのは成分の名前だけです。量や使い道までは分かりません。
- 「使えない」「一覧にない」は、その地域の決まりの話です。体に良い悪いを判定するものではありません。どれも日本では使うことが認められている成分です。
- 乳化剤や香料のような「まとめ名」と、表示しなくてよい加工助剤は判定できません。
- 決まりの内容は 2026年12月に調べたものです。原文で確かめきれなかったものは、画面に「要確認」と出しています。輸出や販売の判断には、かならず各地域の原文を確かめてください。

## 動かし方

```
npm install
npm run dev
```

http://localhost:5580 を開きます。

| コマンド | 内容 |
|---|---|
| `npm test` | 照合ロジックのテスト |
| `npm run typecheck` | 型の点検 |
| `npm run map` | 地図の線（`lib/map-land.json`・`lib/map-regions.json`）を作り直す |

## 中身

| 場所 | 役割 |
|---|---|
| `lib/rules.ts` | 決まりの一覧と出どころ |
| `lib/match.ts` | 成分表示の文章を決まりに当てる |
| `app/api/product/[code]/route.ts` | バーコードから成分表示を引く |
| `app/Checker.tsx` | 入力・掲示板・くわしい結果 |
| `app/WorldMap.tsx` | 地図 |
| `scripts/build-map.mjs` | 地図データを作る |

## データの出どころ

- 商品データ: [Open Food Facts](https://world.openfoodfacts.org/)・[Open Beauty Facts](https://world.openbeautyfacts.org/)（Open Database License）
- 地図: Natural Earth（world-atlas・us-atlas）
