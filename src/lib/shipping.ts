// Ground Advantage is free when the order subtotal reaches this (in cents).
export const FREE_SHIPPING_CENTS = 3000;

// Placeholder prices in cents; set real ones once postage is known.
export const SHIPPING_METHODS = {
  ground: { label: 'USPS Ground Advantage', cents: 800, freeOverThreshold: true },
  priority: { label: 'USPS Priority Mail', cents: 1400, freeOverThreshold: false },
} as const;

export type ShippingMethod = keyof typeof SHIPPING_METHODS;

export const isShippingMethod = (value: string): value is ShippingMethod =>
  value in SHIPPING_METHODS;

export function shippingCost(method: ShippingMethod, subtotalCents: number) {
  const m = SHIPPING_METHODS[method];
  return m.freeOverThreshold && subtotalCents >= FREE_SHIPPING_CENTS ? 0 : m.cents;
}

// The lower 48 plus Washington, D.C.
export const STATES: [string, string][] = [
  ['AL', 'Alabama'], ['AZ', 'Arizona'], ['AR', 'Arkansas'], ['CA', 'California'],
  ['CO', 'Colorado'], ['CT', 'Connecticut'], ['DE', 'Delaware'], ['DC', 'District of Columbia'],
  ['FL', 'Florida'], ['GA', 'Georgia'], ['ID', 'Idaho'], ['IL', 'Illinois'],
  ['IN', 'Indiana'], ['IA', 'Iowa'], ['KS', 'Kansas'], ['KY', 'Kentucky'],
  ['LA', 'Louisiana'], ['ME', 'Maine'], ['MD', 'Maryland'], ['MA', 'Massachusetts'],
  ['MI', 'Michigan'], ['MN', 'Minnesota'], ['MS', 'Mississippi'], ['MO', 'Missouri'],
  ['MT', 'Montana'], ['NE', 'Nebraska'], ['NV', 'Nevada'], ['NH', 'New Hampshire'],
  ['NJ', 'New Jersey'], ['NM', 'New Mexico'], ['NY', 'New York'], ['NC', 'North Carolina'],
  ['ND', 'North Dakota'], ['OH', 'Ohio'], ['OK', 'Oklahoma'], ['OR', 'Oregon'],
  ['PA', 'Pennsylvania'], ['RI', 'Rhode Island'], ['SC', 'South Carolina'], ['SD', 'South Dakota'],
  ['TN', 'Tennessee'], ['TX', 'Texas'], ['UT', 'Utah'], ['VT', 'Vermont'],
  ['VA', 'Virginia'], ['WA', 'Washington'], ['WV', 'West Virginia'], ['WI', 'Wisconsin'],
  ['WY', 'Wyoming'],
];

export const isShippableState = (code: string) => STATES.some(([c]) => c === code);