import land from "@/lib/map-land.json";
import styles from "./map.module.css";

/** 陸地の線。重いのでサーバー側で描いて、ブラウザーに送る JS には入れない。 */
export function MapLand() {
  return <path className={styles.land} d={land.land} />;
}
