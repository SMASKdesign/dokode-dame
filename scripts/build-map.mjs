// 世界地図（太平洋を真ん中）の線を、画面で使う SVG の道すじに前もって直しておく。
// 出力: lib/map-land.json（陸地。サーバー側だけで使う）と lib/map-regions.json（地域の形と目印の位置）   実行: npm run map
import { readFileSync, writeFileSync } from "node:fs";
import { geoEqualEarth, geoPath, geoCentroid } from "d3-geo";
import { feature, merge } from "topojson-client";

const W = 1000;
const H = 500;
const world = JSON.parse(readFileSync(new URL("../node_modules/world-atlas/countries-50m.json", import.meta.url)));
const us = JSON.parse(readFileSync(new URL("../node_modules/us-atlas/states-10m.json", import.meta.url)));

const projection = geoEqualEarth().rotate([-150, 0]).fitExtent([[6, 6], [W - 6, H - 6]], { type: "Sphere" });

// 小数1けたに丸め、同じ点の連続を捨てる。細かすぎる点（0.6px 未満の動き）も捨てる。
function toPath(object, minStep = 0.8, minPoints = 3) {
  const out = [];
  let last = null;
  let pending = null;
  const ctx = {
    moveTo(x, y) { flush(); out.push(`M${r(x)},${r(y)}`); last = [x, y]; },
    lineTo(x, y) {
      if (last && Math.hypot(x - last[0], y - last[1]) < minStep) { pending = [x, y]; return; }
      pending = null;
      out.push(`L${r(x)},${r(y)}`); last = [x, y];
    },
    closePath() { pending = null; out.push("Z"); },
    arc() {}, rect() {}, bezierCurveTo() {}, quadraticCurveTo() {}, arcTo() {},
  };
  function flush() { pending = null; }
  const r = (n) => String(Math.round(n * 10) / 10);
  geoPath(projection, ctx)(object);
  // 点が3つに満たない輪（つぶれた小島）は捨てる。
  return out.join("").split(/(?=M)/).filter((ring) => (ring.match(/L/g) ?? []).length >= minPoints || !ring.endsWith("Z")).join("");
}

const EU = ["040","056","100","191","196","203","208","233","246","250","276","300","348","372","380","428","440","442","470","528","616","620","642","703","705","724","752"];
const countries = world.objects.countries.geometries;
const pick = (ids) => countries.filter((g) => ids.includes(g.id));
const point = (lonlat) => projection(lonlat).map((n) => Math.round(n * 10) / 10);

const land = toPath(feature(world, world.objects.land), 1.8, 6);
const sphere = toPath({ type: "Sphere" }, 2);
const euShape = merge(world, pick(EU));
const states = us.objects.states.geometries;
const state = (id) => feature(us, states.find((g) => g.id === id));
// ヨーロッパ大陸の目印は、フランス領ギアナなどの飛び地に引っぱられないよう決め打ちにする。
const regions = {
  jp: { d: toPath(feature(world, pick(["392"])[0])), at: point([138, 37]) },
  eu: { d: toPath(euShape), at: point([10, 50]) },
  us: { d: toPath(feature(world, pick(["840"])[0])), at: point([-98, 40]) },
  kr: { d: toPath(feature(world, pick(["410"])[0])), at: point([127.8, 36.3]) },
  ca: { d: toPath(state("06"), 0.4), at: point(geoCentroid(state("06"))) },
  tx: { d: toPath(state("48"), 0.4), at: point(geoCentroid(state("48"))) },
  hi: { d: toPath(state("15"), 0.2), at: point([-157.5, 20.8]) },
};

console.log(Object.entries(regions).map(([k, v]) => k + ":" + v.d.length).join(" "), "land:" + land.length);
writeFileSync(new URL("../lib/map-land.json", import.meta.url), JSON.stringify({ width: W, height: H, sphere, land }));
writeFileSync(new URL("../lib/map-regions.json", import.meta.url), JSON.stringify(regions));
console.log("land", Math.round(land.length / 1024) + "KB", "regions", Math.round(JSON.stringify(regions).length / 1024) + "KB");
