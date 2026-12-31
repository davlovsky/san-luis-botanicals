export interface CartLine {
  variantId: number;
  slug: string;
  name: string;
  variant: string;
  price: string;
  qty: number;
  stock?: number; // last known stock for this weight
}

const KEY = 'slb-cart-v2';

export function read(): CartLine[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]');
  } catch {
    return [];
  }
}

export function write(lines: CartLine[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    // storage blocked (private mode etc.); the page still works, the cart just won't persist
  }
  render(lines);
}

// Returns false when the cart already holds all the stock there is.
export function add(item: Omit<CartLine, 'qty'>): boolean {
  const lines = read();
  const existing = lines.find((l) => l.variantId === item.variantId);
  const limit = item.stock ?? Infinity;
  if ((existing?.qty ?? 0) >= limit) return false;

  if (existing) {
    existing.qty += 1;
    existing.stock = item.stock;
    existing.price = item.price;
  } else {
    lines.push({ ...item, qty: 1 });
  }
  write(lines);
  return true;
}

export function render(lines: CartLine[] = read()) {
  const count = lines.reduce((n, l) => n + l.qty, 0);
  document.querySelectorAll('[data-cart-count]').forEach((el) => {
    el.textContent = String(count);
  });

  const list = document.querySelector<HTMLElement>('[data-order-lines]');
  const empty = document.querySelector<HTMLElement>('[data-order-empty]');
  const checkout = document.querySelector<HTMLElement>('[data-checkout]');

  if (list) {
    list.replaceChildren(
      ...lines.map((l) => {
        const li = document.createElement('li');
        li.textContent = l.name + (l.variant ? `, ${l.variant}` : '') + (l.qty > 1 ? ` × ${l.qty}` : '');
        return li;
      }),
    );
    list.hidden = lines.length === 0;
  }
  if (empty) empty.hidden = lines.length > 0;
  if (checkout) checkout.hidden = lines.length === 0;
}

const timers = new WeakMap<HTMLElement, number>();

function flash(button: HTMLElement, text: string) {
  const original = button.dataset.originalText ?? button.textContent ?? '';
  button.dataset.originalText = original;
  button.textContent = text;
  clearTimeout(timers.get(button));
  timers.set(
    button,
    window.setTimeout(() => {
      button.textContent = original;
      delete button.dataset.originalText;
    }, 1400),
  );
}

document.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLElement>('[data-add]');
  if (!button || button.hasAttribute('disabled')) return;

  // On a product page the chosen weight comes from the radio buttons;
  // on the home page the button carries the default weight itself.
  const group = button.dataset.variantGroup;
  const chosen = group
    ? document.querySelector<HTMLInputElement>(`input[name="${group}"]:checked`)
    : null;

  const variantId = Number(chosen?.value ?? button.dataset.variantId);
  if (!variantId) return;

  const stockText = chosen?.dataset.stock ?? button.dataset.stock;
  const stock = stockText !== undefined && stockText !== '' ? Number(stockText) : undefined;

  const added = add({
    variantId,
    slug: button.dataset.add ?? '',
    name: button.dataset.name ?? '',
    variant: chosen?.dataset.label ?? button.dataset.variant ?? '',
    price: chosen?.dataset.price ?? button.dataset.price ?? '',
    stock,
  });

  flash(button, added ? 'Added' : `All ${stock} in cart`);
});

// Keep several open tabs in step
window.addEventListener('storage', (event) => {
  if (event.key === KEY) render();
});

render();