import { env } from 'cloudflare:workers';
import { MAX_FEATURED } from './admin'

export interface Variant {
  id: number;
  label: string;
  priceCents: number;
  stockQty: number;
}

export interface ProductImage {
  id: number;
  width: number;
  height: number;
  alt: string;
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
  image: ProductImage[];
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
  image: [],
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

     const { results: images } = await db
    .prepare(`SELECT id, width, height, alt FROM product_images
              WHERE product_id = ? ORDER BY sort_order, id`)
    .bind(row.id)
    .all<ProductImage>();

  return { ...toProduct(row, results), images };
}

// Show "Only N left" at or below this many.
export const LOW_STOCK = 5;

export interface FeaturedProduct {
  slug: string;
  name: string;
  botanical: string;
  fromPrice: number | null;
  inStock: boolean;
  image: ProductImage | null;
}

export async function getFeatured(): Promise<FeaturedProduct[]> {
  const { results } = await env.DB
    .prepare(`
      SELECT p.slug, p.name, p.botanical,
        (SELECT MIN(price_cents) FROM variants v WHERE v.product_id = p.id AND v.active = 1) AS from_price,
        (SELECT COALESCE(SUM(stock_qty), 0) FROM variants v WHERE v.product_id = p.id AND v.active = 1) AS stock,
        i.id AS image_id, i.width AS image_width, i.height AS image_height, i.alt AS image_alt
      FROM products p
      LEFT JOIN product_images i ON i.id = (
        SELECT id FROM product_images WHERE product_id = p.id ORDER BY sort_order, id LIMIT 1
      )
      WHERE p.featured_at IS NOT NULL AND p.active = 1
      ORDER BY p.featured_at
      LIMIT ?`)
    .bind(MAX_FEATURED)
    .all<{
      slug: string;
      name: string;
      botanical: string;
      from_price: number | null;
      stock: number;
      image_id: number | null;
      image_width: number | null;
      image_height: number | null;
      image_alt: string | null;
    }>();

  return results.map((r) => ({
    slug: r.slug,
    name: r.name,
    botanical: r.botanical,
    fromPrice: r.from_price,
    inStock: r.stock > 0,
    image: r.image_id
      ? { id: r.image_id, width: r.image_width ?? 0, height: r.image_height ?? 0, alt: r.image_alt ?? '' }
      : null,
  }));
}