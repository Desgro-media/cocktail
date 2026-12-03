// Product data for COCKTAIL CUSTOM PRINTS (instagram.com/cocktail_custom_)
//
// ⚠️  PRICES BELOW ARE PLACEHOLDERS — edit `price` / `mrp` for each product.
// 📷  PRODUCT PHOTOS: drop files into /public/products/ named  <slug>-1.jpg, <slug>-2.jpg ...
//     (until a photo exists, a branded placeholder tile is shown automatically)

export const BRAND = {
  name: 'COCKTAIL CUSTOM PRINTS',
  short: 'COCKTAIL',
  handle: 'cocktail_custom_',
  instagram: 'https://www.instagram.com/cocktail_custom_/',
  whatsapp: 'https://wa.me/message/ULSJXJDDOUOVL1',
  city: 'Trivandrum, Kerala',
  // Registered business details (shown on Contact, policies and footer; the payment gateway checks these)
  legalName: 'COCKTAIL MENS WEAR',
  address: 'Kulavikonam, Nedumangad, Thiruvananthapuram, Kerala 695541, India',
  email: 'cocktailcustom@gmail.com',
  phone: '+91 79941 40677',
  phoneHref: 'tel:+917994140677',
  refundDays: 10,
  tagline: 'Print whatever you imagine',
};

export const ADULT_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
export const KIDS_SIZES = ['20', '22', '24', '26', '28', '30', '32', '34', '36', '38'];

// WHO IT'S FOR: the main way to shop (Men's, Ladies', Boys, Kids).
// ⚠️  Size charts and age ranges per section are still to come from the client.
export const SECTIONS = [
  { id: 'men', name: "Men's", desc: 'Shirts, combos, tees and hoodies for men' },
  { id: 'ladies', name: "Ladies'", desc: 'Custom prints for women' },
  { id: 'boys', name: 'Boys', desc: 'For teens and older boys' },
  {
    id: 'kids',
    name: 'Kids',
    desc: 'For little ones',
    children: [
      { id: 'kids-boys', name: 'Kids Boys', desc: 'For little boys' },
      { id: 'kids-girls', name: 'Kids Girls', desc: 'For little girls' },
    ],
  },
];

// Flat list including the Kids sub-sections, for lookups by id
export const ALL_SECTIONS = SECTIONS.flatMap((s) => [s, ...(s.children || [])]);
// Leaf sections (Men's, Ladies', Boys, Kids Boys, Kids Girls) for menus and chips
export const SECTION_LINKS = ALL_SECTIONS.filter((s) => !s.children);
export const sectionName = (id) => ALL_SECTIONS.find((s) => s.id === id)?.name;

// Does a product belong in a section? ('kids' matches both Kids Boys and Kids Girls)
export const inSection = (product, id) => {
  const section = ALL_SECTIONS.find((s) => s.id === id);
  const ids = section?.children ? [id, ...section.children.map((c) => c.id)] : [id];
  return product.for.some((f) => ids.includes(f));
};

// PRODUCT TYPE: second filter inside each section
export const CATEGORIES = [
  { id: 'shirts', name: 'Printed Shirts', desc: 'Custom themed shirts, front & back prints' },
  { id: 'combos', name: 'Shirt & Mund Combos', desc: 'Matching shirt and mund sets' },
  { id: 'tshirts', name: 'T-Shirts', desc: 'Your design on a soft tee' },
  { id: 'hoodies', name: 'Hoodies', desc: 'Custom printed hoodies' },
  { id: 'caps', name: 'Caps', desc: 'Custom printed caps' },
];

const img = (slug) => [`/products/${slug}-1.jpg`, `/products/${slug}-2.jpg`];

// Photo files that exist in /public/products (second image is optional)
const PHOTOS = {
  'temple-themed-shirt': ['/products/temple-themed-shirt-1.jpg', '/products/temple-themed-shirt-2.jpg'],
  'sabarimala-back-print-shirt': ['/products/sabarimala-back-print-shirt-1.jpg'],
};
const photos = (slug) => PHOTOS[slug] || img(slug);

const ALL_PRODUCTS = [
  {
    id: 'temple-themed-shirt',
    slug: 'temple-themed-shirt',
    name: 'TEMPLE THEMED SHIRT',
    category: 'shirts',
    for: ['men'],
    tagline: 'Your temple, printed your way',
    badge: 'Bestseller',
    inStock: true,
    price: 799,
    mrp: 999,
    sizes: ADULT_SIZES,
    images: photos('temple-themed-shirt'),
    reel: 'DejnJE5h_hw',
    description:
      'A custom printed shirt themed on your temple or festival. Send us the design or the idea and we print it, as seen on our Instagram reels.',
    details: ['Fully customised print', 'Front and back print options', 'DM / WhatsApp us with your design'],
  },
  {
    id: 'sabarimala-back-print-shirt',
    slug: 'sabarimala-back-print-shirt',
    name: 'SABARIMALA BACK PRINT SHIRT',
    category: 'shirts',
    for: ['men'],
    tagline: 'Swami Ayyappan themed back print',
    badge: 'Season Special',
    inStock: true,
    price: 799,
    mrp: 999,
    sizes: ADULT_SIZES,
    images: photos('sabarimala-back-print-shirt'),
    reel: 'Dee4LAHh1_G',
    description:
      'Sabarimala themed shirt with a bold back print. Customise the artwork, names and text for your group or family.',
    details: ['Back print design', 'Group and bulk orders welcome', 'DM for customisation'],
  },
  {
    id: 'murugan-shirt-mund-combo',
    slug: 'murugan-shirt-mund-combo',
    name: 'LORD MURUGAN SHIRT & MUND COMBO',
    category: 'combos',
    for: ['men'],
    tagline: 'Themed shirt with matching mund',
    badge: 'Combo',
    inStock: true,
    price: 1499,
    mrp: 1799,
    sizes: ADULT_SIZES,
    images: img('murugan-shirt-mund-combo'),
    reel: 'DeqRZN4B2zE',
    description:
      'A Lord Murugan themed printed shirt paired with a matching mund. Ideal for festivals, poojas and family functions.',
    details: ['Shirt + mund set', 'Customisable theme', 'DM for customisation'],
  },
  {
    id: 'shiva-parvathi-shirt',
    slug: 'shiva-parvathi-shirt',
    name: 'SHIVA PARVATHI PRINTED SHIRT',
    category: 'shirts',
    for: ['men'],
    tagline: 'Devotional print, made to order',
    inStock: true,
    price: 799,
    mrp: 999,
    sizes: ADULT_SIZES,
    images: img('shiva-parvathi-shirt'),
    reel: 'DeT-q49Bjs4',
    description: 'A Shiva Parvathi themed printed shirt, customised for you.',
    details: ['Custom print', 'Made to order'],
  },
  {
    id: 'black-mund-combo',
    slug: 'black-mund-combo',
    name: 'CUSTOM PRINT BLACK MUND COMBO',
    category: 'combos',
    for: ['men'],
    tagline: 'Black mund, ready to dispatch',
    inStock: true,
    price: 1499,
    mrp: 1799,
    sizes: ADULT_SIZES,
    images: img('black-mund-combo'),
    reel: 'DdiXyX0hDiG',
    description: 'Customised printed shirt with a black mund, ready to dispatch.',
    details: ['Shirt + black mund', 'Custom print', 'All India shipping'],
  },
  {
    id: 'custom-tshirt',
    slug: 'custom-tshirt',
    name: 'CUSTOM PRINTED T-SHIRT',
    category: 'tshirts',
    for: ['men', 'ladies', 'boys'],
    tagline: 'Print whatever you imagine',
    inStock: true,
    price: 499,
    mrp: 649,
    sizes: ADULT_SIZES,
    images: img('custom-tshirt'),
    description: 'Send us your idea, photo or logo and we print it on a T-shirt.',
    details: ['Any design, any theme', 'Single pieces or bulk', 'DM / WhatsApp to order'],
  },
  {
    id: 'custom-hoodie',
    slug: 'custom-hoodie',
    name: 'CUSTOM PRINTED HOODIE',
    category: 'hoodies',
    for: ['men', 'ladies', 'boys'],
    tagline: 'Your design, front and back',
    inStock: true,
    price: 1199,
    mrp: 1499,
    sizes: ADULT_SIZES,
    images: img('custom-hoodie'),
    description: 'Custom printed hoodies for teams, events and everyday wear.',
    details: ['Custom print', 'Bulk orders welcome'],
  },
  {
    id: 'custom-cap',
    slug: 'custom-cap',
    name: 'CUSTOM PRINTED CAP',
    category: 'caps',
    for: ['men', 'ladies', 'boys'],
    tagline: 'Logos, names, artwork',
    inStock: true,
    price: 299,
    mrp: 399,
    sizes: ['Free Size'],
    images: img('custom-cap'),
    description: 'Custom printed caps with your logo, name or artwork.',
    details: ['Free size', 'Bulk orders welcome'],
  },
];

// ---------------------------------------------------------------------------
// SEASONAL COLLECTIONS
// ---------------------------------------------------------------------------
export const COLLECTIONS = [
  {
    id: 'christmas',
    name: 'Christmas Collection',
    tagline: "Men's shirts for the season. Santa, reindeer and snowy nights, plus devotional prints of Jesus, Mother Mary and the cross. Printed to order in Trivandrum.",
    banner: '/products/christmas/christmas-collection-banner.jpg',
  },
];
export const collectionName = (id) => COLLECTIONS.find((c) => c.id === id)?.name;

// ⚠️  PRICES ARE PLACEHOLDERS (same as our other printed shirts) — confirm with the client.
const xmas = (slug, name, tagline, description, extraImages = []) => ({
  id: slug,
  slug,
  name,
  category: 'shirts',
  for: ['men'],
  collection: 'christmas',
  tagline,
  badge: 'Christmas',
  inStock: true,
  price: 799,
  mrp: 999,
  sizes: ADULT_SIZES,
  images: [`/products/christmas/${slug}${extraImages.length ? '-1' : ''}.jpg`, ...extraImages],
  description,
  details: ['Full colour print', 'Made to order in Trivandrum', 'Custom names or text on request'],
});

const CHRISTMAS = [
  xmas('santas-village-red-shirt', "SANTA'S VILLAGE RED SHIRT", 'All-over Santa and snowy chapel print',
    'A bold red shirt with a full colour Santa, gifts and a snowy chapel print across the front.'),
  xmas('last-supper-navy-shirt', 'THE LAST SUPPER NAVY SHIRT', 'Devotional print under the guiding star',
    'Navy shirt with The Last Supper printed across the front, lit by a glowing cross above.'),
  xmas('mother-mary-sky-blue-shirt', 'MOTHER MARY SKY BLUE SHIRT', 'Mother Mary, lilies and the church',
    'A sky blue shirt with Mother Mary in prayer, lilies and a church in the clouds.'),
  xmas('cross-of-light-black-shirt', 'CROSS OF LIGHT BLACK SHIRT', 'The cross at sunrise',
    'Black shirt with a glowing cross on the hill at sunrise, printed across the front.'),
  xmas('santa-side-print-white-shirt', 'SANTA SIDE PRINT WHITE SHIRT', 'Santa peeking in with holly and berries',
    'Clean white shirt with Santa and holly printed down the side, finished with red cuff detail.',
    ['/products/christmas/santa-side-print-white-shirt-2.jpg']),
  xmas('santa-stripe-maroon-shirt', 'SANTA STRIPE MAROON SHIRT', 'Santa face with a white racing stripe',
    'Maroon shirt with a minimal Santa face and a white stripe down the front.'),
  xmas('christmas-tree-maroon-shirt', 'CHRISTMAS TREE MAROON SHIRT', 'Christmas script, tree and reindeer',
    'Maroon shirt with Christmas lettering, a line art tree and reindeer, and a white stripe.'),
  xmas('christmas-eve-green-shirt', 'CHRISTMAS EVE GREEN SHIRT', "Santa's sleigh over a snowy cottage",
    "Deep green shirt with Santa's sleigh across the moon and a snowy cottage at the hem."),
  xmas('holy-night-navy-shirt', 'HOLY NIGHT NAVY SHIRT', 'Cross and snowy cottage print',
    'Navy shirt with a red and white cross on the chest and a snowy cottage scene at the hem.'),
  xmas('sleigh-night-white-shirt', 'SLEIGH NIGHT WHITE SHIRT', "Santa's sleigh and a red cottage",
    "White shirt with Santa's sleigh across the moon and a red cottage among the pines."),
  xmas('reindeer-winter-white-shirt', 'REINDEER WINTER WHITE SHIRT', 'Reindeer, snowflakes and pines',
    'White shirt with a leaping reindeer, snowflakes and a winter cottage in line art.'),
  xmas('he-is-risen-white-shirt', 'HE IS RISEN WHITE SHIRT', 'The risen Christ and the open tomb',
    'White shirt with the risen Christ, the open tomb and lilies in warm sunrise colours.'),
  xmas('good-shepherd-white-shirt', 'GOOD SHEPHERD WHITE SHIRT', 'Jesus holding the lamb',
    'White shirt with Jesus the Good Shepherd holding a lamb, printed down one side.'),
  xmas('calvary-sunrise-cream-shirt', 'CALVARY SUNRISE CREAM SHIRT', 'Three crosses at sunrise',
    'Cream shirt with Jesus and the three crosses of Calvary against a golden sunrise.'),
  xmas('crown-of-thorns-white-shirt', 'CROWN OF THORNS WHITE SHIRT', 'Half portrait, crown of thorns',
    'White shirt with a half portrait of Jesus wearing the crown of thorns, printed down one side.'),
  xmas('passion-black-shirt', 'PASSION BLACK SHIRT', 'Crown of thorns and the cross at dusk',
    'Black shirt with Jesus in the crown of thorns and the cross on the hill at dusk.'),
];

// Order: existing products with real photos, then the Christmas collection, then items still awaiting photos.
// These are the starting products: the first time the site talks to the database they are copied into it,
// and from then on products are managed in the admin panel (/admin). This list is only used as a fallback
// when the database can't be reached (for example `npm run dev`, which doesn't run the api/ functions).
const hasPhoto = (p) => p.slug in PHOTOS;
export const PRODUCTS = [
  ...ALL_PRODUCTS.filter(hasPhoto),
  ...CHRISTMAS.map((p) => ({ ...p, hasPhoto: true })),
  ...ALL_PRODUCTS.filter((p) => !hasPhoto(p)).map((p) => ({ ...p, hasPhoto: false })),
].map((p) => ({ hasPhoto: true, ...p }));
// True when a product has a real photo (not the branded placeholder tile)
export const hasRealPhoto = (p) => p.hasPhoto !== false && p.images?.length > 0;

export const FAQS = [
  {
    id: 1,
    category: 'Orders',
    question: 'How do I place an order?',
    answer:
      'Add items to your bag and check out, or message us directly on WhatsApp or Instagram DM with your design and we will confirm everything with you.',
  },
  {
    id: 2,
    category: 'Product',
    question: 'Can I get my own design printed?',
    answer:
      'Yes. We print whatever you imagine: names, temple and festival themes, logos, photos and more on T-shirts, shirts, hoodies and caps. Share your idea and we will guide you.',
  },
  {
    id: 3,
    category: 'Orders',
    question: 'Do you take bulk or group orders?',
    answer: 'Yes, group, temple, family and team orders are welcome. Message us with the quantity and sizes.',
  },
  {
    id: 4,
    category: 'Product',
    question: 'Do you have kids sizes?',
    answer: 'Yes, our kids printed shirts are available in sizes 20 to 38.',
  },
  {
    id: 5,
    category: 'Delivery',
    question: 'Do you ship across India?',
    answer: 'Yes. We are based in Trivandrum, Kerala, ship all over India, and also ship to selected countries (UAE, Gulf, UK, USA and more).',
  },
];

export const USPS = [
  { title: 'FULLY CUSTOM', text: 'Your idea, your design, printed exactly the way you imagine it.' },
  { title: 'INDIA & WORLDWIDE SHIPPING', text: 'Based in Trivandrum, delivering across India and abroad.' },
  { title: 'FOR EVERYONE', text: 'Adults, kids (sizes 20 to 38), couples, dad & son combos and groups.' },
  { title: 'T-SHIRTS • SHIRTS • HOODIES • CAPS', text: 'One studio for everything you want to wear.' },
];
