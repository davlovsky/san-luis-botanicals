export interface CartLine {
  slug: string;
  name: string;
  variant: string;
  price: string;
  qty: number;
}

const KEY = 'slb-cart';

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

export function add(item: Omit<CartLine, 'qty'>) {
  const lines = read();
  const existing = lines.find((l) => l.slug === item.slug && l.variant === item.variant);
  if (existing) existing.qty += 1;
  else lines.push({ ...item, qty: 1 });
  write(lines);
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

document.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLElement>('[data-add]');
  if (!button) return;

  // On a product page the chosen weight comes from the radio buttons;
  // on the home page the button carries the default weight itself.
  const group = button.dataset.variantGroup;
  const chosen = group
    ? document.querySelector<HTMLInputElement>(`input[name="${group}"]:checked`)
    : null;

  add({
    slug: button.dataset.add ?? '',
    name: button.dataset.name ?? '',
    variant: chosen?.dataset.label ?? button.dataset.variant ?? '',
    price: chosen?.dataset.price ?? button.dataset.price ?? '',
  });

  const original = button.textContent;
  button.textContent = 'Added';
  setTimeout(() => {
    button.textContent = original;
  }, 1200);
});

// Keep several open tabs in step
window.addEventListener('storage', (event) => {
  if (event.key === KEY) render();
});

render();