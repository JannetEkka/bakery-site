// Menu, copied from Divine Confections' own menu cards and Christmas Cake Menu (Dec 2026).
// price: null means "price coming soon" and the item can't be ordered yet.
// perLoad: how many of this size fit in ONE oven load (three 500 g cakes per load). 0 = doesn't use the oven.
// image: a picture from the menu card, shown with "Picture for illustration" until Mom adds her own photo.

const one = (price, perLoad, label = '') => [{ id: 'std', label, price, perLoad }];
// Cakes come in 150 g, 250 g, 500 g and 1 kg. Jannet (Dec 11): same rate per gram as the 500 g price.
const cake = (per500) => [
  { id: '150g', label: '150 g', price: Math.round(per500 * 0.3), perLoad: 9 },
  { id: '250g', label: '250 g', price: Math.round(per500 / 2), perLoad: 6 },
  { id: '500g', label: '500 g', price: per500, perLoad: 3 },
  { id: '1kg', label: '1 kg', price: per500 * 2, perLoad: 1.5 },
];
const muffin = [
  { id: 'large', label: 'Large', price: 150, perLoad: 6 },
  { id: 'mini', label: 'Mini', price: 40, perLoad: 12 },
];

export const CATEGORIES = [
  { id: 'christmas', name: 'Christmas Cakes', blurb: 'Rum and plum cakes in 150 g, 250 g, 500 g and 1 kg.' },
  { id: 'loaves', name: 'Pound Cakes', blurb: 'Pound cakes in 150 g, 250 g, 500 g and 1 kg.' },
  { id: 'sweet', name: 'Sweet Treats', blurb: 'Muffins, cookies, cheesecake and chocolates.' },
  { id: 'savoury', name: 'Savoury', blurb: 'Bakes, momos, chops and sandwiches.' },
  { id: 'beverages', name: 'Beverages', blurb: 'From our menu card.' },
];

// [id, category, name, variants, extra]. Descriptions say only what the menu card or the name says.
const rows = [
  ['christmas-rum-cake', 'christmas', 'Classic Christmas Rum Cake', cake(1000), { featured: 1, description: 'Rich, moist and flavourful cake with assorted nuts and dried fruits soaked in premium rum.', note: 'Contains rum.' }],
  ['alcohol-free-plum-cake', 'christmas', 'Alcohol-Free Plum Cake', cake(700), { featured: 1, tags: ['alcohol-free'], description: 'A traditional Christmas delight with premium dried fruits and nuts.' }],
  ['eggless-plum-cake', 'christmas', 'Alcohol-Free Eggless Plum Cake', cake(750), { featured: 1, tags: ['eggless', 'alcohol-free'], description: 'A wholesome, eggless delight with assorted dry fruits.' }],

  // The menu card gave one price per loaf; we take a loaf as 500 g (to confirm with Manju).
  ['vanilla-pound-cake', 'loaves', 'Vanilla Pound Cake', cake(500), { description: 'Vanilla pound cake, baked as a loaf.' }],
  ['fruit-pound-cake', 'loaves', 'Fruit Pound Cake', cake(600), { featured: 1, description: 'Pound cake with dried fruit, baked as a loaf.' }],
  ['chocolate-pound-cake', 'loaves', 'Chocolate Pound Cake', cake(600), { description: 'Chocolate pound cake, baked as a loaf.' }],

  ['blueberry-crumble-muffin', 'sweet', 'Blueberry Crumble Muffin', muffin, { description: 'Blueberry muffin with a crumble top.' }],
  ['double-chocolate-crumble-muffin', 'sweet', 'Double Chocolate Crumble Muffin', muffin, { description: 'Chocolate muffin with a chocolate crumble top.' }],
  ['almond-frangipane-muffin', 'sweet', 'Almond Frangipane Muffin', muffin, { description: 'Muffin with almond frangipane.' }],
  ['sea-salt-choco-chip-cookies', 'sweet', 'Brown Sugar Sea Salt Choco Chip Cookies', one(150, 12), { description: 'Choco chip cookies made with brown sugar and a pinch of sea salt.' }],
  ['nankhatai-cookies', 'sweet', 'Nankhatai Cookies', one(250, 1, '200 g'), { description: 'Nankhatai, the classic Indian shortbread cookie.' }],
  ['cheesecake', 'sweet', 'Cheesecake', one(200, 8), { description: 'Cheesecake made in Manju’s home kitchen.' }],
  ['doughnut', 'sweet', 'Doughnut', one(100, 0, '1 piece'), { description: 'Doughnut, priced per piece.' }],
  ['waffles-with-sauce', 'sweet', 'Waffles with Sauce', one(200, 0), { description: 'Waffles served with sauce.' }],
  ['single-chocolates', 'sweet', 'Single Chocolates', one(20, 0, '1 piece'), { description: 'Homemade chocolates, priced per piece.' }],
  ['festive-chocolate-bar', 'sweet', 'Festive Chocolate Bar with Nuts', one(80, 0), { description: 'Chocolate bar with nuts.' }],

  ['chicken-cheese-bread-roll', 'savoury', 'Chicken Cheese Bread Roll', one(150, 6), { diet: 'nonveg', tags: ['speciality'], description: 'Bread roll filled with chicken and cheese.' }],
  ['chicken-cheese-sub', 'savoury', 'Chicken Cheese Sub/Sandwich', one(250, 0), { diet: 'nonveg', description: 'Sub roll or sandwich with chicken and cheese.' }],
  ['chicken-keema-samosa', 'savoury', 'Chicken Keema Samosa', one(60, 0), { diet: 'nonveg', description: 'Samosa filled with chicken keema (minced chicken).' }],
  ['herbed-chicken-cheese-quiche', 'savoury', 'Herbed Chicken Cheese Quiche', one(200, 6), { diet: 'nonveg', description: 'Quiche with chicken, cheese and herbs.' }],
  ['steamed-chicken-momos', 'savoury', 'Steamed Chicken Momos', one(150, 0, '5 pieces'), { diet: 'nonveg', description: 'Steamed momos with a chicken filling.' }],
  ['fish-finger', 'savoury', 'Fish Finger', one(150, 0, '2 pieces'), { diet: 'nonveg', description: 'Fish fingers.' }],
  ['paneer-sub', 'savoury', 'Paneer Sub/Sandwich', one(250, 0), { diet: 'veg', description: 'Sub roll or sandwich with paneer.' }],
  ['paneer-zingy-parcel', 'savoury', 'Paneer Zingy Parcel', one(100, 6), { diet: 'veg', description: 'Baked parcel with a spicy paneer filling.' }],
  ['vegetable-chop', 'savoury', 'Vegetable Chop', one(140, 0, '2 pieces'), { diet: 'veg', tags: ['speciality'], description: 'Bengali vegetable chop.' }],
  ['herbed-mushroom-quiche', 'savoury', 'Herbed Mushroom Quiche', one(175, 6), { diet: 'veg', description: 'Quiche with mushrooms and herbs.' }],
  ['steamed-veg-momos', 'savoury', 'Steamed Veg Momos', one(125, 0, '5 pieces'), { diet: 'veg', description: 'Steamed momos with a vegetable filling.' }],
  ['korean-cream-cheese-bun', 'savoury', 'Korean Cream Cheese Bun', one(180, 6), { description: 'Korean-style bun filled with cream cheese.' }],

  // Drinks don't travel well as pre-orders, so they start switched off. Mom can switch them on.
  ['kala-khatta-mojito', 'beverages', 'Kala Khatta Mojito', one(100, 0), { available: 0, tags: ['speciality'], description: 'Mojito with kala khatta (black plum) syrup.' }],
  ['kokum-mojito', 'beverages', 'Kokum Mojito', one(100, 0), { available: 0, tags: ['speciality'], description: 'Mojito with kokum.' }],
  ['coffee', 'beverages', 'Coffee', [
    { id: 'milk', label: 'Milk', price: 20, perLoad: 0 },
    { id: 'black', label: 'Black', price: 50, perLoad: 0 },
  ], { available: 0, description: 'Milk coffee or black coffee.' }],
  ['tea', 'beverages', 'Tea', [
    { id: 'masala', label: 'Masala', price: 20, perLoad: 0 },
    { id: 'green-black', label: 'Green / Black', price: 40, perLoad: 0 },
  ], { available: 0, description: 'Masala chai, green tea or black tea.' }],
];

export const SEED_ITEMS = rows.map(([id, category, name, variants, extra = {}], i) => ({
  id,
  category,
  name,
  description: extra.description || '',
  note: extra.note || '',
  variants,
  diet: extra.diet || '',
  tags: extra.tags || [],
  available: extra.available ?? 1,
  featured: extra.featured || 0,
  sort: i,
  photo_id: null,
  image: `/img/menu/${id}.webp`, // every item has a menu-card picture (public/img/menu)
  image_note: 'illustration',
}));

// Bump when SEED_ITEMS change in a way the live database should pick up (see ensureDb in functions/api).
export const MENU_VERSION = 2;

// Photos of Manju's real work for the public gallery. Screenshots were cropped to the cake; names of
// children and a family photo in the background are blurred. More can be added from Admin → Photos.
export const GALLERY_SEED = [
  ['/img/cake-wedding.webp', 'Four-tier wedding cake with red roses', 'Weddings'],
  ['/img/manju-communion.webp', 'Manju with a First Holy Communion cake', 'Celebrations'],
  ['/img/christmas-box.webp', 'Christmas gift box with plum cakes', 'Hampers'],
  ['/img/cake-confirmation.webp', 'Confirmation cake with fresh roses', 'Celebrations'],
  ['/img/cake-chocolate-drip.webp', 'Chocolate drip birthday cake', 'Birthdays'],
  ['/img/cake-birthday-gold.webp', 'Gold drip birthday cake with butterflies', 'Birthdays'],
  ['/img/hamper.webp', 'Wooden gift hamper with jars', 'Hampers'],
  ['/img/cake-fruit-birthday.webp', 'Fresh-fruit birthday cake', 'Birthdays'],
  ['/img/cake-purple-drip.webp', 'Purple drip cake with a macaron', 'Birthdays'],
];
export const GALLERY_TAGS = ['Birthdays', 'Weddings', 'Celebrations', 'Hampers', 'Other'];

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
  orders_before_site: '0',
  gcal_ics_url: '',
};
