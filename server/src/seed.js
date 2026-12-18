export const BUILDER = {
  basePrice: 249,
  bases: [
    { id: 'classic', name: 'Classic Neapolitan', note: '48-hour dough, soft and charred', price: 0 },
    { id: 'wholewheat', name: 'Whole wheat', note: 'Nutty, wholesome and hearty', price: 40 },
    { id: 'glutenfree', name: 'Gluten-free', note: 'Light, crisp rice-flour base', price: 70 },
    { id: 'sourdough', name: 'Sourdough', note: 'A little tang, a lot of character', price: 60 },
    { id: 'thin', name: 'Thin & crispy', note: 'Cracker-thin with a golden snap', price: 20 },
  ],
  sauces: [
    { id: 'marinara', name: 'San Marzano', note: 'Slow-cooked tomato and basil', price: 0 },
    { id: 'garlic', name: 'White garlic', note: 'Cream, roasted garlic, herbs', price: 20 },
    { id: 'arrabbiata', name: 'Arrabbiata', note: 'Chilli-spiked tomato', price: 20 },
    { id: 'pesto', name: 'Basil pesto', note: 'Basil, pine nut, parmesan', price: 40 },
    { id: 'oil', name: 'Olive oil & herbs', note: 'Light, fragrant, simple', price: 0 },
  ],
  cheeses: [
    { id: 'mozzarella', name: 'Fior di latte', note: 'Milky, delicate mozzarella', price: 0 },
    { id: 'buffalo', name: 'Buffalo mozzarella', note: 'Rich, soft and tangy', price: 70 },
    { id: 'cheddar', name: 'Aged cheddar', note: 'Sharp and golden', price: 40 },
    { id: 'smoked', name: 'Smoked scamorza', note: 'Mellow smoky finish', price: 60 },
    { id: 'vegan', name: 'Plant-based', note: 'Cashew mozzarella', price: 60 },
  ],
  veg: [
    { id: 'mushroom', name: 'Mushrooms', price: 40, count: 9 },
    { id: 'olive', name: 'Black olives', price: 35, count: 11 },
    { id: 'tomato', name: 'Tomato', price: 30, count: 8 },
    { id: 'onion', name: 'Red onion', price: 25, count: 9 },
    { id: 'basil', name: 'Fresh basil', price: 20, count: 8 },
    { id: 'chilli', name: 'Red chilli', price: 25, count: 6 },
    { id: 'pepper', name: 'Banana pepper', price: 30, count: 10 },
    { id: 'parsley', name: 'Parsley', price: 15, count: 9 },
    { id: 'pepperoni', name: 'Pepperoni', price: 70, count: 10 },
  ],
};


// Ingredient facts used to derive allergens, diets and spice for every product and custom pizza.
export const META = {
  classic: { name: 'Classic Neapolitan dough', allergens: ['gluten'] },
  wholewheat: { name: 'Whole wheat dough', allergens: ['gluten'] },
  glutenfree: { name: 'Gluten-free dough (rice and maize flour)', allergens: [], note: 'Made in a kitchen that also handles gluten' },
  sourdough: { name: 'Sourdough', allergens: ['gluten'] },
  thin: { name: 'Thin crust dough', allergens: ['gluten'] },
  marinara: { name: 'San Marzano tomato sauce', allergens: [] },
  garlic: { name: 'White garlic sauce (cream, garlic, herbs)', allergens: ['milk'], dairy: true },
  arrabbiata: { name: 'Arrabbiata sauce (chilli tomato)', allergens: [], spice: 2 },
  pesto: { name: 'Basil pesto (pine nut, parmesan)', allergens: ['nuts', 'milk'], dairy: true },
  oil: { name: 'Herbed olive oil', allergens: [] },
  mozzarella: { name: 'Fior di latte mozzarella', allergens: ['milk'], dairy: true },
  buffalo: { name: 'Buffalo mozzarella', allergens: ['milk'], dairy: true },
  cheddar: { name: 'Aged cheddar', allergens: ['milk'], dairy: true },
  smoked: { name: 'Smoked scamorza', allergens: ['milk'], dairy: true },
  vegan: { name: 'Plant-based cheese (cashew)', allergens: ['nuts'] },
  mushroom: { name: 'Mushrooms', allergens: [] }, olive: { name: 'Black olives', allergens: [] }, tomato: { name: 'Tomato', allergens: [] },
  onion: { name: 'Red onion', allergens: [] }, basil: { name: 'Fresh basil', allergens: [] }, chilli: { name: 'Red chilli', allergens: [], spice: 2 },
  pepper: { name: 'Banana pepper', allergens: [], spice: 1 }, parsley: { name: 'Parsley', allergens: [] },
  pepperoni: { name: 'Pepperoni (pork)', allergens: [], meat: true, spice: 1 }, prawn: { name: 'Prawns', allergens: ['crustaceans'], meat: true },
};
export const SPICE_LABEL = ['Not spicy', 'Mild', 'Medium', 'Hot'];
export function facts(ids) {
  const rows = ids.map(i => META[i]).filter(Boolean);
  const allergens = [...new Set(rows.flatMap(r => r.allergens))].sort();
  const vegetarian = !rows.some(r => r.meat); const vegan = vegetarian && !rows.some(r => r.dairy);
  const spice = Math.min(3, rows.reduce((m, r) => Math.max(m, r.spice || 0), 0) + (rows.filter(r => r.spice).length > 1 ? 1 : 0));
  return { ingredients: rows.map(r => r.name), allergens, vegetarian, vegan, spice };
}

const mk = (id, name, kind, desc, price, image, recipe, extra = {}) => {
  const f = facts(recipe);
  return { id, name, kind, desc, price, image: `/img/pizza/${image}.webp`, category: 'classic', recipe, size: '12 inch · 8 slices · serves 1–2', mins: 30, tags: [], ...f, veg: f.vegetarian, ...extra };
};
export const seedProducts = [
  mk('margherita', 'Margherita Fresca', 'The classic', 'San Marzano tomato sauce, fior di latte mozzarella and fresh basil on classic 48-hour Neapolitan dough.', 399, 'margherita', ['classic', 'marinara', 'mozzarella', 'basil'], { tags: ['Classic'] }),
  mk('diavola', 'Diavola Piccante', 'A little heat', 'Pepperoni, fior di latte mozzarella and arrabbiata sauce on classic dough. Hot: the chilli sauce and the pepperoni both bring heat.', 549, 'diavola', ['classic', 'arrabbiata', 'mozzarella', 'pepperoni'], { category: 'meat', tags: ['Spicy'] }),
  mk('quattro', 'Quattro Stagioni', 'Four seasons', 'Black olives, mushrooms, tomato and pepperoni over San Marzano sauce and mozzarella.', 589, 'quattro', ['classic', 'marinara', 'mozzarella', 'olive', 'mushroom', 'tomato', 'pepperoni'], { category: 'meat' }),
  mk('garden', 'Giardino', 'Garden fresh', 'Tomato, red onion, black olives, mushrooms and basil on San Marzano sauce and mozzarella.', 479, 'garden', ['classic', 'marinara', 'mozzarella', 'tomato', 'onion', 'olive', 'mushroom', 'basil'], { category: 'veg' }),
  mk('frutti', 'Frutti di Mare', 'From the coast', 'Prawns on white garlic sauce with mozzarella and parsley. Mild, creamy, no tomato sauce.', 649, 'frutti', ['classic', 'garlic', 'mozzarella', 'prawn', 'parsley'], { category: 'seafood', tags: ['New'], mins: 35 }),
  mk('veggie', 'Veggie Supreme', 'Loaded', 'Banana pepper, red onion, black olives and mushrooms with mozzarella on San Marzano sauce.', 449, 'veggie', ['classic', 'marinara', 'mozzarella', 'pepper', 'onion', 'olive', 'mushroom'], { category: 'veg' }),
  mk('bbq', 'Smoky Cheddar & Pepperoni', 'Crisp and rich', 'Pepperoni, aged cheddar and red onion on a thin, crisp base with San Marzano sauce.', 569, 'bbq', ['thin', 'marinara', 'cheddar', 'pepperoni', 'onion'], { category: 'meat' }),
  mk('seafood', 'Prawn & Chilli', 'Catch of the day', 'Prawns, red chilli and parsley on white garlic sauce with mozzarella. Medium heat.', 679, 'seafood', ['classic', 'garlic', 'mozzarella', 'prawn', 'chilli', 'parsley'], { category: 'seafood', tags: ['Chef pick'], mins: 35 }),
];

const I = (id, name, unit, stock, min, category) => ({ id, name, unit, stock, min, category });
export const seedIngredients = [
  I('classic', 'Classic dough', 'kg', 42, 15, 'base'), I('wholewheat', 'Whole wheat dough', 'kg', 18, 10, 'base'), I('glutenfree', 'Gluten-free dough', 'kg', 6, 8, 'base'),
  I('sourdough', 'Sourdough', 'kg', 14, 8, 'base'), I('thin', 'Thin crust dough', 'kg', 22, 10, 'base'),
  I('marinara', 'San Marzano sauce', 'L', 30, 10, 'sauce'), I('garlic', 'White garlic sauce', 'L', 12, 6, 'sauce'), I('arrabbiata', 'Arrabbiata sauce', 'L', 5, 6, 'sauce'),
  I('pesto', 'Basil pesto', 'L', 9, 4, 'sauce'), I('oil', 'Herbed olive oil', 'L', 16, 5, 'sauce'),
  I('mozzarella', 'Fior di latte', 'kg', 35, 12, 'cheese'), I('buffalo', 'Buffalo mozzarella', 'kg', 8, 6, 'cheese'), I('cheddar', 'Aged cheddar', 'kg', 15, 6, 'cheese'),
  I('smoked', 'Smoked scamorza', 'kg', 7, 5, 'cheese'), I('vegan', 'Plant-based cheese', 'kg', 4, 5, 'cheese'),
  I('mushroom', 'Mushrooms', 'kg', 11, 5, 'topping'), I('olive', 'Black olives', 'kg', 13, 4, 'topping'), I('tomato', 'Tomatoes', 'kg', 20, 8, 'topping'), I('onion', 'Red onion', 'kg', 17, 6, 'topping'),
  I('basil', 'Fresh basil', 'kg', 3, 3, 'topping'), I('chilli', 'Red chilli', 'kg', 6, 3, 'topping'), I('pepper', 'Banana pepper', 'kg', 9, 4, 'topping'), I('parsley', 'Parsley', 'kg', 5, 2, 'topping'),
  I('pepperoni', 'Pepperoni', 'kg', 10, 6, 'topping'), I('prawn', 'Prawns', 'kg', 7, 5, 'topping'),
];

for (const k of ['bases', 'sauces', 'cheeses', 'veg']) BUILDER[k] = BUILDER[k].map(o => ({ ...o, allergens: META[o.id]?.allergens || [], spice: META[o.id]?.spice || 0, dairy: !!META[o.id]?.dairy, meat: !!META[o.id]?.meat, detail: META[o.id]?.name, note: o.note || META[o.id]?.note }));
