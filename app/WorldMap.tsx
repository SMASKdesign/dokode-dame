"use client";

import type { CSSProperties, ReactNode } from "react";
import shapes from "@/lib/map-regions.json";
import type { RegionState } from "@/lib/match.ts";
import { ALL_REGIONS, type RegionId } from "@/lib/regions.ts";
import styles from "./map.module.css";

type ShapeId = RegionId | "jp";
const SHAPES = shapes as Record<ShapeId, { d: string; at: number[] }>;

/** 地図の上に出す短い名前と、目印からのずらし方 */
const TAGS: Record<RegionId, { name: string; dx: number; dy: number; anchor: "start" | "middle" | "end" }> = {
  eu: { name: "EU", dx: -4, dy: 58, anchor: "middle" },
  us: { name: "アメリカ", dx: 14, dy: -34, anchor: "middle" },
  ca: { name: "カリフォルニア", dx: -16, dy: 5, anchor: "end" },
  tx: { name: "テキサス", dx: 4, dy: 34, anchor: "middle" },
  hi: { name: "ハワイ", dx: 0, dy: 26, anchor: "middle" },
  kr: { name: "韓国", dx: -12, dy: -8, anchor: "end" },
};

const GLYPH: Record<RegionState, string> = { ban: "✕", warn: "△", ok: "○", off: "" };

const [jx, jy] = SHAPES.jp.at;

/** 日本から各地域へ、上にふくらむ弧 */
function arc(id: RegionId): string {
  const [x, y] = SHAPES[id].at;
  const distance = Math.hypot(x - jx, y - jy);
  const lift = Math.min(150, distance * 0.42);
  const cx = Math.round((jx + x) / 2);
  const cy = Math.round((jy + y) / 2 - lift);
  return `M${jx},${jy}Q${cx},${cy} ${x},${y}`;
}
const ARCS = Object.fromEntries(ALL_REGIONS.map((id) => [id, arc(id)])) as Record<RegionId, string>;

// 重なりの順。国の上に州を重ねる。
const DRAW_ORDER: RegionId[] = ["eu", "kr", "us", "ca", "tx", "hi"];

interface Props {
  /** 陸地の絵（サーバー側で描いたもの） */
  land: ReactNode;
  states: Record<RegionId, RegionState> | null;
}

export function WorldMap({ land, states }: Props) {
  const stateOf = (id: RegionId): RegionState => states?.[id] ?? "off";
  // 弧を出す順番（線が1本ずつ伸びるように）
  const flying = DRAW_ORDER.filter((id) => stateOf(id) === "ban" || stateOf(id) === "warn");

  return (
    <svg className={styles.map} viewBox="60 8 880 400" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="5" height="5" className={styles.hatchGround} />
          <rect width="2.4" height="5" className={styles.hatchLine} />
        </pattern>
      </defs>
      {land}
      {DRAW_ORDER.map((id) => (
        <path
          key={id}
          className={styles.region}
          data-state={stateOf(id)}
          d={SHAPES[id].d}
          style={{ "--i": Math.max(0, flying.indexOf(id)) } as CSSProperties}
        />
      ))}
      <path className={styles.home} d={SHAPES.jp.d} />
      {flying.map((id, index) => (
        <path
          key={id}
          className={styles.arc}
          data-state={stateOf(id)}
          d={ARCS[id]}
          pathLength={1}
          style={{ "--i": index } as CSSProperties}
        />
      ))}
      {DRAW_ORDER.map((id) => {
        const state = stateOf(id);
        if (state === "off") return null;
        const [x, y] = SHAPES[id].at;
        const tag = TAGS[id];
        const order = flying.indexOf(id);
        return (
          <g
            key={id}
            className={styles.tag}
            data-state={state}
            transform={`translate(${x} ${y})`}
            style={{ "--i": order < 0 ? 0 : order } as CSSProperties}
          >
            {id === "hi" ? <circle className={styles.ring} r="11" /> : null}
            <circle className={styles.pin} r="3.2" />
            <text x={tag.dx} y={tag.dy} textAnchor={tag.anchor}>
              <tspan className={styles.tagName}>{tag.name} </tspan>
              <tspan className={styles.glyph}>{GLYPH[state]}</tspan>
            </text>
          </g>
        );
      })}
      <g transform={`translate(${jx} ${jy})`} className={styles.tag} data-state="home">
        <circle className={styles.pin} r="3.2" />
        <text x="10" y="20">日本</text>
      </g>
    </svg>
  );
}
