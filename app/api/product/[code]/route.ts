// バーコードの番号から、成分表示を引いてくる。
// 食品は Open Food Facts、化粧品は Open Beauty Facts（どちらも無料・登録なしの公開データ）。
import type { Kind } from "@/lib/regions.ts";

export interface ProductResponse {
  kind: Kind;
  code: string;
  name: string;
  text: string;
  tags: string[];
  url: string;
}

const HOSTS: Record<Kind, string> = {
  food: "world.openfoodfacts.org",
  cosme: "world.openbeautyfacts.org",
};
const FIELDS = "code,product_name,product_name_ja,ingredients_text_ja,ingredients_text,additives_tags";

async function lookup(kind: Kind, code: string): Promise<ProductResponse | "missing" | "down"> {
  try {
    const response = await fetch(`https://${HOSTS[kind]}/api/v2/product/${code}.json?fields=${FIELDS}`, {
      headers: { "User-Agent": "dokode-dame-prototype/0.1", Accept: "application/json" },
      signal: AbortSignal.timeout(12_000),
      next: { revalidate: 86_400 },
    });
    if (response.status === 404) return "missing";
    if (!response.ok) return "down";
    const data = (await response.json()) as { status?: number; product?: Record<string, unknown> };
    const product = data.product;
    if (data.status !== 1 || !product) return "missing";
    const pick = (...keys: string[]) => {
      for (const key of keys) {
        const value = product[key];
        if (typeof value === "string" && value.trim()) return value.trim();
      }
      return "";
    };
    const tags = Array.isArray(product.additives_tags) ? product.additives_tags.filter((tag) => typeof tag === "string") : [];
    return {
      kind,
      code,
      name: pick("product_name_ja", "product_name"),
      text: pick("ingredients_text_ja", "ingredients_text"),
      tags,
      url: `https://${HOSTS[kind]}/product/${code}`,
    };
  } catch {
    return "down";
  }
}

export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^\d{8,14}$/.test(code)) {
    return Response.json({ error: "bad_code" }, { status: 400 });
  }
  // 同じ番号が両方にあることはまず無いので、2つを同時に聞いて早く返す。
  const [food, cosme] = await Promise.all([lookup("food", code), lookup("cosme", code)]);
  const found = [food, cosme].find((result) => typeof result === "object");
  if (found) return Response.json(found);
  if (food === "down" || cosme === "down") {
    return Response.json({ error: "upstream" }, { status: 502 });
  }
  return Response.json({ error: "not_found" }, { status: 404 });
}
