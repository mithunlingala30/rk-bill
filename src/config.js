// Edit this file to change business details, oil types, bottle sizes and default prices.
export const BUSINESS = {
  name: 'Raadha Krishna Oil Mill',
  tagline: 'Goodness of nature in every drop',
  owner: 'Raadha Krishna',
  phone: '+91 98765 43210',
  email: 'info@raoilmill.com',
  address: 'Main Road, [Your City], [State] - [PIN]',
  gstin: '',
  state: 'Andhra Pradesh',
  website: 'https://rk-oil-mill.vercel.app/',
};

// One raw material gives one oil and one cake.
export const MATERIALS = [
  { key: 'groundnut', name: 'Groundnut', raw: 'Groundnut kernels', oil: 'Groundnut oil', cake: 'Groundnut cake', color: '#b9791f', expected: 38 },
  { key: 'sesame', name: 'Sesame', raw: 'Sesame seeds', oil: 'Sesame oil', cake: 'Sesame cake', color: '#7a5a2b', expected: 40 },
  { key: 'coconut', name: 'Coconut', raw: 'Copra (dry coconut)', oil: 'Coconut oil', cake: 'Coconut cake', color: '#3f7f6b', expected: 55 },
  { key: 'sunflower', name: 'Sunflower', raw: 'Sunflower seeds', oil: 'Sunflower oil', cake: 'Sunflower cake', color: '#c9a21a', expected: 33 },
];
export const MAT = Object.fromEntries(MATERIALS.map((m) => [m.key, m]));

export const SIZES = [
  { key: '0.5', litres: 0.5, label: '500 ml' },
  { key: '1', litres: 1, label: '1 L' },
  { key: '2', litres: 2, label: '2 L' },
  { key: '3', litres: 3, label: '3 L' },
  { key: '5', litres: 5, label: '5 L' },
  { key: '15', litres: 15, label: '15 L' },
];
export const SIZE = Object.fromEntries(SIZES.map((s) => [s.key, s]));

export const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Credit'];
export const OIL_DENSITY = 0.92; // kg per litre, used only for the "does it add up" warning

const perLitre = { groundnut: 310, sesame: 560, coconut: 380, sunflower: 180 };
const cakePerKg = { groundnut: 55, sesame: 40, coconut: 35, sunflower: 30 };

export function defaultPrices() {
  const bottle = {};
  const cake = {};
  for (const m of MATERIALS) {
    bottle[m.key] = {};
    for (const s of SIZES) {
      const factor = s.litres >= 5 ? 0.95 : 1;
      const raw = perLitre[m.key] * s.litres * factor + (s.litres < 1 ? 5 : 0);
      bottle[m.key][s.key] = Math.round(raw / 5) * 5;
    }
    cake[m.key] = cakePerKg[m.key];
  }
  return { bottle, cake };
}
