import { env } from 'cloudflare:workers';

export interface Variant {
  id: number;
  label: string;
  priceCents: number;
  stockQty: number;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  botanical: string;
  description: string;
  origin: string;
  lot: string;
  part: string;
  variants: Variant[];
}

export interface Category {
  id: number;
  name: string;
  part: string;
  products: Product[];
}

export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

interface CategoryRow { id: number; name: string; part: string; }
interface ProductRow {
  id: number; category_id: number; slug: string; name: string; botanical: string;
  description: string; origin: string; lot: string; part: string;
}
interface VariantRow { id: number; product_id: number; label: string; price_cents: number; stock_qty: number; }

const PRODUCT_COLUMNS = `p.id, p.category_id, p.slug, p.name, p.botanical,
  p.description, p.origin, p.lot, c.part`;

const toVariant = (v: VariantRow): Variant => ({
  id: v.id,
  label: v.label,
  priceCents: v.price_cents,
  stockQty: v.stock_qty,
});

const toProduct = (p: ProductRow, variants: VariantRow[]): Product => ({
  id: p.id,
  slug: p.slug,
  name: p.name,
  botanical: p.botanical,
  description: p.description,
  origin: p.origin,
  lot: p.lot,
  part: p.part,
  variants: variants.filter((v) => v.product_id === p.id).map(toVariant),
});

export async function getCatalog(): Promise<Category[]> {
  const db = env.DB;
  const [cats, prods, vars] = await db.batch([
    db.prepare('SELECT id, name, part FROM categories ORDER BY sort_order, id'),
    db.prepare(`SELECT ${PRODUCT_COLUMNS}
                FROM products p JOIN categories c ON c.id = p.category_id
                WHERE p.active = 1
                ORDER BY p.sort_order, p.id`),
    db.prepare(`SELECT id, product_id, label, price_cents, stock_qty
                FROM variants WHERE active = 1
                ORDER BY sort_order, id`),
  ]);

  const productRows = prods.results as unknown as ProductRow[];
  const variantRows = vars.results as unknown as VariantRow[];

  return (cats.results as unknown as CategoryRow[])
    .map((c) => ({
      ...c,
      products: productRows
        .filter((p) => p.category_id === c.id)
        .map((p) => toProduct(p, variantRows)),
    }))
    .filter((c) => c.products.length > 0);
}

export async function getProduct(slug: string): Promise<Product | null> {
  const db = env.DB;
  const row = await db
    .prepare(`SELECT ${PRODUCT_COLUMNS}
              FROM products p JOIN categories c ON c.id = p.category_id
              WHERE p.slug = ? AND p.active = 1`)
    .bind(slug)
    .first<ProductRow>();
  if (!row) return null;

  const { results } = await db
    .prepare(`SELECT id, product_id, label, price_cents, stock_qty
              FROM variants WHERE product_id = ? AND active = 1
              ORDER BY sort_order, id`)
    .bind(row.id)
    .all<VariantRow>();

  return toProduct(row, results);
}

// Show "Only N left" at or below this many.
export const LOW_STOCK = 5;