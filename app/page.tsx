import { Checker } from "./Checker.tsx";
import { MapLand } from "./MapLand.tsx";
import styles from "./page.module.css";

export default function Page() {
  return (
    <>
      <Checker land={<MapLand />} />
      <footer className={styles.footer}>
        <h2 className={styles.heading}>この道具が言えること、言えないこと</h2>
        <ul className={styles.notes}>
          <li>
            見ているのは成分の名前だけです。量や使い道までは分からないので、「量によっては表示が必要」のような決まりは、当てはまるかもしれない、という意味で出しています。
          </li>
          <li>
            「使えない」「一覧にない」は、その地域の決まりの話です。体に良い悪いを判定するものではありません。どれも日本では使うことが認められている成分です。
          </li>
          <li>
            乳化剤や香料のような「まとめ名」と、表示しなくてよい加工助剤は、中身が分からないので判定できません。
          </li>
          <li>
            決まりの内容は2026年12月に調べたものです。この試作に入れてあるのは、食品はEU・アメリカ・カリフォルニア州・テキサス州・韓国、化粧品はEU・アメリカ・ハワイ州の、一部の決まりだけです。輸出や販売の判断には、かならず各地域の原文を確かめてください。
          </li>
        </ul>
        <p className={styles.credit}>
          商品データ：
          <a href="https://world.openfoodfacts.org/" target="_blank" rel="noreferrer">
            Open Food Facts
          </a>
          ・
          <a href="https://world.openbeautyfacts.org/" target="_blank" rel="noreferrer">
            Open Beauty Facts
          </a>
          （Open Database License）／地図：Natural Earth（world-atlas・us-atlas）
        </p>
      </footer>
    </>
  );
}
