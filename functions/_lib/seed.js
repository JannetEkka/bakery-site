// First menu, copied from Divine Confections' own menu cards (Dec 2026).
// price: null means "price coming soon" and the item can't be ordered yet.
// perLoad: how many of this fit in ONE oven load. 0 = doesn't use the oven.
// perLoad numbers are first guesses; Mom can change them in Admin → Menu.

const one = (price, perLoad) => [{ id: 'std', label: '', price, perLoad }];
const sizes = (perLoads) => [
  { id: '150g', label: '150 g', price: null, perLoad: perLoads[0] },
  { id: '250g', label: '250 g', price: null, perLoad: perLoads[1] },
  { id: '500g', label: '500 g', price: null, perLoad: perLoads[2] },
];
const muffin = [
  { id: 'large', label: 'Large', price: 150, perLoad: 6 },
  { id: 'mini', label: 'Mini', price: 40, perLoad: 12 },
];

export const CATEGORIES = [
  { id: 'christmas', name: 'Christmas Plum Cakes', blurb: 'Dry cakes for Christmas, in 150 g, 250 g and 500 g.' },
  { id: 'loaves', name: 'Pound Cakes', blurb: 'Loaf cakes, baked to order.' },
  { id: 'sweet', name: 'Sweet Treats', blurb: 'Muffins, cookies, cheesecake and chocolates.' },
  { id: 'savoury', name: 'Savoury', blurb: 'Bakes, momos, chops and sandwiches.' },
  { id: 'beverages', name: 'Beverages', blurb: 'From our menu card.' },
];

// [id, category, name, variants, extra]
const rows = [
  ['classic-plum-cake', 'christmas', 'Classic Plum Cake', sizes([9, 6, 3]), { featured: 1 }],
  ['alcohol-free-plum-cake', 'christmas', 'Alcohol-Free Plum Cake', sizes([9, 6, 3]), { featured: 1, tags: ['alcohol-free'] }],
  ['eggless-plum-cake', 'christmas', 'Eggless Plum Cake', sizes([9, 6, 3]), { featured: 1, tags: ['eggless'] }],

  ['vanilla-pound-cake', 'loaves', 'Vanilla Pound Cake (Loaf)', one(500, 3)],
  ['fruit-pound-cake', 'loaves', 'Fruit Pound Cake (Loaf)', one(600, 3), { featured: 1 }],
  ['chocolate-pound-cake', 'loaves', 'Chocolate Pound Cake (Loaf)', one(600, 3)],

  ['blueberry-crumble-muffin', 'sweet', 'Blueberry Crumble Muffin', muffin],
  ['double-chocolate-crumble-muffin', 'sweet', 'Double Chocolate Crumble Muffin', muffin],
  ['almond-frangipane-muffin', 'sweet', 'Almond Frangipane Muffin', muffin],
  ['sea-salt-choco-chip-cookies', 'sweet', 'Brown Sugar Sea Salt Choco Chip Cookies', one(150, 12)],
  ['nankhatai-cookies', 'sweet', 'Nankhatai Cookies (200 g)', one(250, 1)],
  ['cheesecake', 'sweet', 'Cheesecake', one(200, 8)],
  ['doughnut', 'sweet', 'Doughnut (per pc)', one(100, 0)],
  ['waffles-with-sauce', 'sweet', 'Waffles with Sauce', one(200, 0)],
  ['single-chocolates', 'sweet', 'Single Chocolates', one(20, 0)],
  ['festive-chocolate-bar', 'sweet', 'Festive Chocolate Bar with Nuts', one(80, 0)],

  ['chicken-cheese-bread-roll', 'savoury', 'Chicken Cheese Bread Roll', one(150, 6), { diet: 'nonveg', tags: ['speciality'] }],
  ['chicken-cheese-sub', 'savoury', 'Chicken Cheese Sub/Sandwich', one(250, 0), { diet: 'nonveg' }],
  ['chicken-keema-samosa', 'savoury', 'Chicken Keema Samosa', one(60, 0), { diet: 'nonveg' }],
  ['herbed-chicken-cheese-quiche', 'savoury', 'Herbed Chicken Cheese Quiche', one(200, 6), { diet: 'nonveg' }],
  ['steamed-chicken-momos', 'savoury', 'Steamed Chicken Momos (5 pcs)', one(150, 0), { diet: 'nonveg' }],
  ['fish-finger', 'savoury', 'Fish Finger (2 pcs)', one(150, 0), { diet: 'nonveg' }],
  ['paneer-sub', 'savoury', 'Paneer Sub/Sandwich', one(250, 0), { diet: 'veg' }],
  ['paneer-zingy-parcel', 'savoury', 'Paneer Zingy Parcel', one(100, 6), { diet: 'veg' }],
  ['vegetable-chop', 'savoury', 'Vegetable Chop (2 pcs)', one(140, 0), { diet: 'veg', tags: ['speciality'] }],
  ['herbed-mushroom-quiche', 'savoury', 'Herbed Mushroom Quiche', one(175, 6), { diet: 'veg' }],
  ['steamed-veg-momos', 'savoury', 'Steamed Veg Momos (5 pcs)', one(125, 0), { diet: 'veg' }],
  ['korean-cream-cheese-bun', 'savoury', 'Korean Cream Cheese Bun', one(180, 6)],

  // Drinks don't travel well as pre-orders, so they start switched off. Mom can switch them on.
  ['kala-khatta-mojito', 'beverages', 'Kala Khatta Mojito', one(100, 0), { available: 0, tags: ['speciality'] }],
  ['kokum-mojito', 'beverages', 'Kokum Mojito', one(100, 0), { available: 0, tags: ['speciality'] }],
  ['coffee', 'beverages', 'Coffee', [
    { id: 'milk', label: 'Milk', price: 20, perLoad: 0 },
    { id: 'black', label: 'Black', price: 50, perLoad: 0 },
  ], { available: 0 }],
  ['tea', 'beverages', 'Tea (masala, green or black)', [
    { id: 'masala', label: 'Masala', price: 20, perLoad: 0 },
    { id: 'green-black', label: 'Green / Black', price: 40, perLoad: 0 },
  ], { available: 0 }],
];

export const SEED_ITEMS = rows.map(([id, category, name, variants, extra = {}], i) => ({
  id,
  category,
  name,
  description: '',
  note: '',
  variants,
  diet: extra.diet || '',
  tags: extra.tags || [],
  available: extra.available ?? 1,
  featured: extra.featured || 0,
  sort: i,
  photo_id: null,
}));

export const DEFAULT_SETTINGS = {
  upi_id: '',
  upi_name: 'Divine Confections',
  whatsapp_number: '917003886844',
  lead_days: '1',
  loads_per_day: '4',
  max_days_ahead: '45',
  notice: 'Christmas pre-orders are open! Pan-India shipping is coming soon.',
  callmebot_phone: '',
  callmebot_key: '',
};
