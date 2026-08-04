const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

// Real Unsplash fashion photography — no placehold.co, no local SVG placeholders
// Local SVGs in /public/products, /public/categories remain as on-error fallbacks only.
// Format: https://images.unsplash.com/photo-{id}?w=W&h=H&fit=crop&auto=format&q=80

const U = (id, w = 600, h = 800) =>
  `https://images.unsplash.com/photo-${id}?w=${w}&h=${h}&fit=crop&auto=format&q=80`;

// Category cover images (landscape 4:3)
const CATEGORY_IMAGES = {
  women:             U("1483985988355-763728e1935b", 800, 600),
  men:               U("1617137968427-85924c800a22", 800, 600),
  "curve-plus":      U("1494790108377-be9c29b29330", 800, 600),
  kids:              U("1533827430547-7e3ab6d10ce4", 800, 600),
  shoes:             U("1543163521-1bf539c55dd2",    800, 600),
  bags:              U("1548036161-c6fde57fc0ba",    800, 600),
  accessories:       U("1553062407-98eeb64c6a62",    800, 600),
  dresses:           U("1469334031218-e382a71b716b", 800, 600),
  "ankara-inspired": U("1509631179647-0177331693ae", 800, 600),
  "kente-inspired":  U("1509631179647-0177331693ae", 800, 600),
  sale:              U("1483985988355-763728e1935b", 800, 600),
  "new-arrivals":    U("1469334031218-e382a71b716b", 800, 600),
};

// Product image sets — [primary (portrait), hover/alternate]
// Using real fashion photography; alternate uses a different crop of same or related photo
const PRODUCT_IMGS = {
  // Women's dresses
  dress1:    [U("1469334031218-e382a71b716b"),          U("1520367445093-50dc08a59d9d")],
  dress2:    [U("1520367445093-50dc08a59d9d"),          U("1469334031218-e382a71b716b")],
  dress3:    [U("1525507119428-b1e550dc8f7e"),          U("1483985988355-763728e1935b")],
  // Matching sets / co-ords
  set1:      [U("1512436991641-6745cdb1723f"),          U("1521572163474-6864f9cf17ab")],
  set2:      [U("1521572163474-6864f9cf17ab"),          U("1512436991641-6745cdb1723f")],
  // Tops
  top1:      [U("1583496661160-fb5218310525"),          U("1558618666-fcd25c85cd64")],
  top2:      [U("1558618666-fcd25c85cd64"),             U("1583496661160-fb5218310525")],
  // Jeans / denim
  jeans1:    [U("1542574271-7f3b92e6c821"),             U("1576566588-3b8c1f695628")],
  jeans2:    [U("1576566588-3b8c1f695628"),             U("1542574271-7f3b92e6c821")],
  // Ankara prints
  ankara1:   [U("1509631179647-0177331693ae"),          U("1509631179647-0177331693ae", 600, 800)],
  ankara2:   [U("1509631179647-0177331693ae", 600, 800), U("1483985988355-763728e1935b")],
  // Kente
  kente1:    [U("1509631179647-0177331693ae"),          U("1469334031218-e382a71b716b")],
  // Men's
  mens1:     [U("1617137968427-85924c800a22"),          U("1516257491-1a6de2a9f5fe")],
  mens2:     [U("1516257491-1a6de2a9f5fe"),             U("1617137968427-85924c800a22")],
  mens3:     [U("1523381294911-8d3cead13475"),          U("1617137968427-85924c800a22")],
  // Curve+ / Plus size
  curve1:    [U("1494790108377-be9c29b29330"),          U("1539109136881-3be0616acf4b")],
  curve2:    [U("1539109136881-3be0616acf4b"),          U("1494790108377-be9c29b29330")],
  // Kids
  kids1:     [U("1533827430547-7e3ab6d10ce4"),          U("1514143212312-cc2b3e04baa1")],
  kids2:     [U("1514143212312-cc2b3e04baa1"),          U("1533827430547-7e3ab6d10ce4")],
  // Shoes
  shoes1:    [U("1543163521-1bf539c55dd2"),             U("1542291026-6f8b9023d6a8")],
  shoes2:    [U("1542291026-6f8b9023d6a8"),             U("1543163521-1bf539c55dd2")],
  shoes3:    [U("1595950653106-6c9ebd614d3a"),          U("1543163521-1bf539c55dd2")],
  // Bags
  bag1:      [U("1548036161-c6fde57fc0ba"),             U("1553062407-98eeb64c6a62")],
  bag2:      [U("1553062407-98eeb64c6a62"),             U("1548036161-c6fde57fc0ba")],
  // Party wear
  party1:    [U("1539109136881-3be0616acf4b"),          U("1520367445093-50dc08a59d9d")],
  party2:    [U("1520367445093-50dc08a59d9d"),          U("1525507119428-b1e550dc8f7e")],
  // Office / blazer
  office1:   [U("1573497019940-1c28c88b4f3e"),          U("1512436991641-6745cdb1723f")],
  // Jumpsuit
  jumpsuit1: [U("1583496661160-fb5218310525"),          U("1521572163474-6864f9cf17ab")],
  // Swimwear
  swim1:     [U("1537832816519-689de0ba1ef5"),          U("1520367445093-50dc08a59d9d")],
  // Basics
  basics1:   [U("1576566588-3b8c1f695628"),             U("1542574271-7f3b92e6c821")],
};

const SIZES_WOMEN = ["XS", "S", "M", "L", "XL", "XXL"];
const SIZES_MEN = ["S", "M", "L", "XL", "XXL"];
const SIZES_SHOES = ["36", "37", "38", "39", "40", "41", "42"];

function makeVariants(sizes, colors) {
  const variants = [];
  sizes.forEach((size) => {
    (colors || [{ color: null, colorHex: null }]).forEach(({ color, colorHex }) => {
      variants.push({
        size,
        color,
        colorHex,
        stock: Math.floor(Math.random() * 20) + 3,
        sku: `LMP-${size}-${color ? color.substring(0, 3).toUpperCase() : "DEF"}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      });
    });
  });
  return variants;
}

const WOMEN_COLORS = [
  { color: "Black", colorHex: "#111111" },
  { color: "White", colorHex: "#FFFFFF" },
  { color: "Nude", colorHex: "#E8C9A0" },
];
const BRIGHT_COLORS = [
  { color: "Red", colorHex: "#D62828" },
  { color: "Gold", colorHex: "#C9A84C" },
  { color: "Black", colorHex: "#111111" },
];
const EARTH_COLORS = [
  { color: "Brown", colorHex: "#795548" },
  { color: "Camel", colorHex: "#C19A6B" },
  { color: "Black", colorHex: "#111111" },
];

async function main() {
  console.log("🌱 Seeding LAMPSI database...");

  // Clean existing data
  await prisma.review.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.wishlist.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.coupon.deleteMany();
  await prisma.banner.deleteMany();
  await prisma.user.deleteMany();

  // ─── CATEGORIES ────────────────────────────────────────────────────────────
  const cats = await Promise.all([
    prisma.category.create({ data: { name: "Women", slug: "women", image: CATEGORY_IMAGES.women, sortOrder: 1 } }),
    prisma.category.create({ data: { name: "Curve / Plus", slug: "curve-plus", image: CATEGORY_IMAGES["curve-plus"], sortOrder: 2 } }),
    prisma.category.create({ data: { name: "Men", slug: "men", image: CATEGORY_IMAGES.men, sortOrder: 3 } }),
    prisma.category.create({ data: { name: "Kids", slug: "kids", image: CATEGORY_IMAGES.kids, sortOrder: 4 } }),
    prisma.category.create({ data: { name: "Dresses", slug: "dresses", image: CATEGORY_IMAGES.dresses, sortOrder: 5 } }),
    prisma.category.create({ data: { name: "Shoes", slug: "shoes", image: CATEGORY_IMAGES.shoes, sortOrder: 6 } }),
    prisma.category.create({ data: { name: "Bags", slug: "bags", image: CATEGORY_IMAGES.bags, sortOrder: 7 } }),
    prisma.category.create({ data: { name: "Ankara-Inspired", slug: "ankara-inspired", image: CATEGORY_IMAGES["ankara-inspired"], sortOrder: 8 } }),
    prisma.category.create({ data: { name: "Kente-Inspired", slug: "kente-inspired", image: CATEGORY_IMAGES["kente-inspired"], sortOrder: 9 } }),
    prisma.category.create({ data: { name: "Sale", slug: "sale", image: CATEGORY_IMAGES.sale, sortOrder: 10 } }),
    prisma.category.create({ data: { name: "New Arrivals", slug: "new-arrivals", image: CATEGORY_IMAGES["new-arrivals"], sortOrder: 0 } }),
  ]);

  const [women, curvePlus, men, kids, dresses, shoes, bags, ankara, kente, sale, newArrivals] = cats;

  console.log("✅ Categories created");

  // ─── PRODUCTS ──────────────────────────────────────────────────────────────
  const products = [
    // WOMEN'S DRESSES
    {
      name: "Floral Midi Wrap Dress",
      slug: "floral-midi-wrap-dress",
      description: "A stunning floral midi wrap dress perfect for any occasion. The wrap design is flattering on all body types.",
      price: 185,
      comparePrice: 240,
      categoryId: dresses.id,
      isNew: true,
      isTrending: true,
      isFeatured: true,
      tags: "dress,floral,midi,wrap,women",
      fabric: "100% Polyester",
      careGuide: "Hand wash cold, hang dry",
      images: PRODUCT_IMGS.dress1,
      variants: makeVariants(SIZES_WOMEN, WOMEN_COLORS),
    },
    {
      name: "Satin Cowl-Neck Maxi Dress",
      slug: "satin-cowl-neck-maxi-dress",
      description: "Luxurious satin maxi dress with elegant cowl neckline. Ideal for events, weddings and nights out.",
      price: 265,
      comparePrice: 320,
      categoryId: dresses.id,
      isNew: true,
      isFeatured: true,
      tags: "dress,satin,maxi,cowl,women,party",
      fabric: "Satin Polyester",
      careGuide: "Dry clean recommended",
      images: PRODUCT_IMGS.dress2,
      variants: makeVariants(SIZES_WOMEN, [
        { color: "Black", colorHex: "#111111" },
        { color: "Champagne", colorHex: "#F7E7CE" },
        { color: "Emerald", colorHex: "#50C878" },
      ]),
    },
    {
      name: "Linen Sundress",
      slug: "linen-sundress",
      description: "Breezy linen sundress perfect for the beach, market days, or casual outings.",
      price: 120,
      comparePrice: 160,
      categoryId: women.id,
      isNew: true,
      tags: "dress,linen,casual,women,sundress",
      fabric: "55% Linen, 45% Cotton",
      careGuide: "Machine wash cold",
      images: PRODUCT_IMGS.dress3,
      variants: makeVariants(SIZES_WOMEN, [
        { color: "White", colorHex: "#FFFFFF" },
        { color: "Sky Blue", colorHex: "#87CEEB" },
        { color: "Dusty Pink", colorHex: "#DCAEBF" },
      ]),
    },

    // MATCHING SETS
    {
      name: "Ribbed Co-ord Set",
      slug: "ribbed-coord-set",
      description: "On-trend ribbed co-ord set with cropped top and high-waist trousers. Perfect for brunch or evening outings.",
      price: 195,
      comparePrice: 250,
      categoryId: women.id,
      isNew: true,
      isTrending: true,
      tags: "set,coord,ribbed,top,trousers,women",
      fabric: "92% Polyester, 8% Spandex",
      careGuide: "Machine wash cold",
      images: PRODUCT_IMGS.set1,
      variants: makeVariants(SIZES_WOMEN, [
        { color: "Sage Green", colorHex: "#8FBC8F" },
        { color: "Caramel", colorHex: "#C19A6B" },
        { color: "Black", colorHex: "#111111" },
      ]),
    },
    {
      name: "Satin Two-Piece Set",
      slug: "satin-two-piece-set",
      description: "Elegant satin two-piece set with cami top and wide-leg pants. A must-have for special occasions.",
      price: 280,
      comparePrice: 350,
      categoryId: women.id,
      isFeatured: true,
      isTrending: true,
      tags: "set,satin,two-piece,women,occasion",
      fabric: "Satin Polyester",
      careGuide: "Dry clean recommended",
      images: PRODUCT_IMGS.set2,
      variants: makeVariants(["XS", "S", "M", "L", "XL"], [
        { color: "Ivory", colorHex: "#FFFFF0" },
        { color: "Blush", colorHex: "#FFB6C1" },
        { color: "Black", colorHex: "#111111" },
      ]),
    },

    // TOPS
    {
      name: "Seamless Bodysuit",
      slug: "seamless-bodysuit",
      description: "Flattering seamless bodysuit with snap closure. Pairs perfectly with jeans or skirts.",
      price: 95,
      comparePrice: 120,
      categoryId: women.id,
      isNew: true,
      tags: "top,bodysuit,seamless,women",
      fabric: "88% Nylon, 12% Spandex",
      careGuide: "Hand wash cold",
      images: PRODUCT_IMGS.top1,
      variants: makeVariants(SIZES_WOMEN, [
        { color: "Black", colorHex: "#111111" },
        { color: "White", colorHex: "#FFFFFF" },
        { color: "Nude", colorHex: "#E8C9A0" },
        { color: "Red", colorHex: "#D62828" },
      ]),
    },
    {
      name: "Ruched Crop Top",
      slug: "ruched-crop-top",
      description: "Trendy ruched crop top with adjustable tie detail. Style with high-waist jeans or a skirt.",
      price: 75,
      comparePrice: 95,
      categoryId: women.id,
      isNew: true,
      isTrending: true,
      tags: "top,crop,ruched,women",
      fabric: "96% Polyester, 4% Spandex",
      careGuide: "Machine wash cold",
      images: PRODUCT_IMGS.top2,
      variants: makeVariants(["XS", "S", "M", "L"], BRIGHT_COLORS),
    },

    // JEANS
    {
      name: "High-Waist Skinny Jeans",
      slug: "high-waist-skinny-jeans",
      description: "Classic high-waist skinny jeans that hug your curves perfectly. A wardrobe essential.",
      price: 175,
      comparePrice: 220,
      categoryId: women.id,
      isNew: false,
      isTrending: true,
      tags: "jeans,skinny,high-waist,women,denim",
      fabric: "98% Cotton, 2% Elastane",
      careGuide: "Machine wash cold, do not tumble dry",
      images: PRODUCT_IMGS.jeans1,
      variants: makeVariants(["XS", "S", "M", "L", "XL"], [
        { color: "Dark Blue", colorHex: "#00008B" },
        { color: "Black", colorHex: "#111111" },
        { color: "Light Blue", colorHex: "#ADD8E6" },
      ]),
    },
    {
      name: "Straight-Leg Jeans",
      slug: "straight-leg-jeans",
      description: "90s-inspired straight-leg jeans. The relaxed cut is effortlessly cool.",
      price: 165,
      categoryId: women.id,
      isTrending: true,
      tags: "jeans,straight,90s,women,denim",
      fabric: "100% Cotton Denim",
      careGuide: "Machine wash cold",
      images: PRODUCT_IMGS.jeans2,
      variants: makeVariants(SIZES_WOMEN, [
        { color: "Medium Wash", colorHex: "#6B8EAD" },
        { color: "Black", colorHex: "#111111" },
      ]),
    },

    // ANKARA-INSPIRED
    {
      name: "Ankara Print Wrap Dress",
      slug: "ankara-print-wrap-dress",
      description: "Vibrant Ankara-inspired print wrap dress celebrating Ghana's rich fabric traditions.",
      price: 210,
      comparePrice: 270,
      categoryId: ankara.id,
      isNew: true,
      isTrending: true,
      isFeatured: true,
      tags: "ankara,dress,wrap,Ghana,African,print",
      fabric: "Cotton Blend",
      careGuide: "Hand wash cold, line dry",
      images: PRODUCT_IMGS.ankara1,
      variants: makeVariants(SIZES_WOMEN, null),
    },
    {
      name: "Ankara Co-ord Set",
      slug: "ankara-coord-set",
      description: "Matching Ankara co-ord set with top and wide-leg trousers. A bold fashion statement.",
      price: 245,
      comparePrice: 310,
      categoryId: ankara.id,
      isNew: true,
      isFeatured: true,
      tags: "ankara,set,coord,women,African,print",
      fabric: "Cotton",
      careGuide: "Hand wash cold",
      images: PRODUCT_IMGS.ankara2,
      variants: makeVariants(SIZES_WOMEN, null),
    },

    // KENTE-INSPIRED
    {
      name: "Kente-Trim Evening Gown",
      slug: "kente-trim-evening-gown",
      description: "Stunning evening gown with authentic Kente fabric trim. Perfect for weddings and church occasions.",
      price: 450,
      comparePrice: 580,
      categoryId: kente.id,
      isNew: true,
      isFeatured: true,
      tags: "kente,gown,evening,occasion,Ghana,wedding",
      fabric: "Chiffon with Kente trim",
      careGuide: "Dry clean only",
      images: PRODUCT_IMGS.kente1,
      variants: makeVariants(["S", "M", "L", "XL", "XXL"], null),
    },

    // MEN'S
    {
      name: "Slim-Fit Chinos",
      slug: "slim-fit-chinos",
      description: "Smart slim-fit chinos for the modern Ghanaian man. Perfect for office or weekend wear.",
      price: 165,
      comparePrice: 200,
      categoryId: men.id,
      isNew: true,
      isTrending: true,
      tags: "men,chinos,trousers,slim,office",
      fabric: "98% Cotton, 2% Elastane",
      careGuide: "Machine wash cold",
      images: PRODUCT_IMGS.mens1,
      variants: makeVariants(SIZES_MEN, [
        { color: "Khaki", colorHex: "#C19A6B" },
        { color: "Navy", colorHex: "#001F5B" },
        { color: "Black", colorHex: "#111111" },
        { color: "Olive", colorHex: "#808000" },
      ]),
    },
    {
      name: "Premium Polo Shirt",
      slug: "premium-polo-shirt",
      description: "Classic premium polo shirt with embroidered LAMPSI logo. A versatile staple for every man.",
      price: 120,
      comparePrice: 150,
      categoryId: men.id,
      isNew: true,
      tags: "men,polo,shirt,top,classic",
      fabric: "100% Piqué Cotton",
      careGuide: "Machine wash warm",
      images: PRODUCT_IMGS.mens2,
      variants: makeVariants(SIZES_MEN, [
        { color: "White", colorHex: "#FFFFFF" },
        { color: "Black", colorHex: "#111111" },
        { color: "Navy", colorHex: "#001F5B" },
        { color: "Red", colorHex: "#D62828" },
      ]),
    },
    {
      name: "African Print Kaftan",
      slug: "african-print-kaftan",
      description: "Comfortable and stylish African print kaftan. Perfect for casual wear, beach days, or relaxed occasions.",
      price: 195,
      comparePrice: 250,
      categoryId: men.id,
      isTrending: true,
      isFeatured: true,
      tags: "men,kaftan,African,print,casual",
      fabric: "100% Cotton",
      careGuide: "Machine wash cold, line dry",
      images: PRODUCT_IMGS.mens3,
      variants: makeVariants(SIZES_MEN, null),
    },

    // CURVE PLUS
    {
      name: "Curve+ Wrap Midi Dress",
      slug: "curve-wrap-midi-dress",
      description: "Flattering wrap midi dress designed specifically for curves. Adjustable wrap tie for the perfect fit.",
      price: 195,
      comparePrice: 250,
      categoryId: curvePlus.id,
      isNew: true,
      isTrending: true,
      isFeatured: true,
      tags: "curve,plus,dress,midi,wrap,inclusive",
      fabric: "Jersey Fabric",
      careGuide: "Machine wash cold",
      images: PRODUCT_IMGS.curve1,
      variants: makeVariants(["L", "XL", "XXL", "3XL", "4XL"], [
        { color: "Black", colorHex: "#111111" },
        { color: "Burgundy", colorHex: "#800020" },
        { color: "Navy", colorHex: "#001F5B" },
      ]),
    },
    {
      name: "Curve+ Blazer Co-ord",
      slug: "curve-blazer-coord",
      description: "Power co-ord blazer and trouser set for the plus-size boss lady.",
      price: 310,
      comparePrice: 390,
      categoryId: curvePlus.id,
      isNew: true,
      tags: "curve,plus,blazer,coord,office,women",
      images: PRODUCT_IMGS.curve2,
      variants: makeVariants(["L", "XL", "XXL", "3XL"], [
        { color: "Black", colorHex: "#111111" },
        { color: "White", colorHex: "#FFFFFF" },
      ]),
    },

    // KIDS
    {
      name: "Girls' Tutu Party Dress",
      slug: "girls-tutu-party-dress",
      description: "Adorable tutu party dress for girls aged 2-12. Perfect for birthdays, church, and special occasions.",
      price: 85,
      comparePrice: 110,
      categoryId: kids.id,
      isNew: true,
      tags: "kids,girls,dress,tutu,party",
      fabric: "Tulle over satin lining",
      careGuide: "Hand wash gently",
      images: PRODUCT_IMGS.kids1,
      variants: makeVariants(["2Y", "4Y", "6Y", "8Y", "10Y", "12Y"], [
        { color: "Pink", colorHex: "#FFB6C1" },
        { color: "Purple", colorHex: "#9B59B6" },
        { color: "White", colorHex: "#FFFFFF" },
      ]),
    },
    {
      name: "Boys' Safari Set",
      slug: "boys-safari-set",
      description: "Matching safari shirt and shorts set for boys. Cool and comfortable for active little ones.",
      price: 75,
      comparePrice: 95,
      categoryId: kids.id,
      tags: "kids,boys,set,safari,casual",
      images: PRODUCT_IMGS.kids2,
      variants: makeVariants(["2Y", "4Y", "6Y", "8Y", "10Y"], [
        { color: "Khaki", colorHex: "#C19A6B" },
        { color: "Navy", colorHex: "#001F5B" },
      ]),
    },

    // SHOES
    {
      name: "Block Heel Mule",
      slug: "block-heel-mule",
      description: "Chic block heel mule with cushioned insole. Comfortable enough for all-day wear.",
      price: 185,
      comparePrice: 230,
      categoryId: shoes.id,
      isNew: true,
      isTrending: true,
      isFeatured: true,
      tags: "shoes,heels,mule,block,women",
      images: PRODUCT_IMGS.shoes1,
      variants: makeVariants(SIZES_SHOES, [
        { color: "Nude", colorHex: "#E8C9A0" },
        { color: "Black", colorHex: "#111111" },
        { color: "White", colorHex: "#FFFFFF" },
      ]),
    },
    {
      name: "Platform Sandals",
      slug: "platform-sandals",
      description: "Trendy platform sandals with adjustable ankle strap. Adds height without sacrificing comfort.",
      price: 155,
      comparePrice: 195,
      categoryId: shoes.id,
      isTrending: true,
      tags: "shoes,sandals,platform,women",
      images: PRODUCT_IMGS.shoes2,
      variants: makeVariants(SIZES_SHOES, EARTH_COLORS),
    },
    {
      name: "Classic White Sneakers",
      slug: "classic-white-sneakers",
      description: "Clean, minimal white sneakers. Goes with everything — truly a wardrobe essential.",
      price: 165,
      categoryId: shoes.id,
      isNew: true,
      tags: "shoes,sneakers,white,casual,unisex",
      images: PRODUCT_IMGS.shoes3,
      variants: makeVariants(["36", "37", "38", "39", "40", "41", "42", "43", "44"], [
        { color: "White", colorHex: "#FFFFFF" },
        { color: "Black", colorHex: "#111111" },
      ]),
    },

    // BAGS
    {
      name: "Structured Mini Bag",
      slug: "structured-mini-bag",
      description: "Polished structured mini bag with chain strap. Holds your essentials in style.",
      price: 195,
      comparePrice: 245,
      categoryId: bags.id,
      isNew: true,
      isFeatured: true,
      tags: "bag,mini,chain,structured,women",
      images: PRODUCT_IMGS.bag1,
      variants: [
        { size: null, color: "Black", colorHex: "#111111", stock: 15, sku: "LMP-BAG-BLK" },
        { size: null, color: "Camel", colorHex: "#C19A6B", stock: 10, sku: "LMP-BAG-CML" },
        { size: null, color: "White", colorHex: "#FFFFFF", stock: 8, sku: "LMP-BAG-WHT" },
      ],
    },
    {
      name: "Beaded Clutch Bag",
      slug: "beaded-clutch-bag",
      description: "Handcrafted beaded clutch bag — a conversation starter at any event.",
      price: 130,
      comparePrice: 170,
      categoryId: bags.id,
      isTrending: true,
      tags: "bag,clutch,beaded,handcrafted,Ghana,event",
      images: PRODUCT_IMGS.bag2,
      variants: [
        { size: null, color: "Gold", colorHex: "#C9A84C", stock: 12, sku: "LMP-BCH-GLD" },
        { size: null, color: "Silver", colorHex: "#C0C0C0", stock: 8, sku: "LMP-BCH-SLV" },
        { size: null, color: "Red", colorHex: "#D62828", stock: 6, sku: "LMP-BCH-RED" },
      ],
    },

    // PARTY WEAR
    {
      name: "Bodycon Party Dress",
      slug: "bodycon-party-dress",
      description: "Head-turning bodycon dress for nights out, birthday events, and parties.",
      price: 165,
      comparePrice: 210,
      categoryId: dresses.id,
      isNew: true,
      isTrending: true,
      tags: "dress,bodycon,party,night-out,women",
      fabric: "Stretch Jersey",
      careGuide: "Hand wash cold",
      images: PRODUCT_IMGS.party1,
      variants: makeVariants(["XS", "S", "M", "L", "XL"], [
        { color: "Red", colorHex: "#D62828" },
        { color: "Black", colorHex: "#111111" },
        { color: "Electric Blue", colorHex: "#0047AB" },
      ]),
    },
    {
      name: "Sequin Cami Top",
      slug: "sequin-cami-top",
      description: "All-over sequin cami top that catches the light perfectly. Pair with jeans or a mini skirt.",
      price: 115,
      comparePrice: 145,
      categoryId: women.id,
      isTrending: true,
      tags: "top,sequin,cami,party,women",
      fabric: "Sequin on mesh backing",
      careGuide: "Hand wash cold",
      images: PRODUCT_IMGS.party2,
      variants: makeVariants(["XS", "S", "M", "L", "XL"], [
        { color: "Gold", colorHex: "#C9A84C" },
        { color: "Silver", colorHex: "#C0C0C0" },
        { color: "Black", colorHex: "#111111" },
      ]),
    },

    // OFFICE LOOKS
    {
      name: "Power Blazer Set",
      slug: "power-blazer-set",
      description: "Sharp blazer and trouser co-ord set for the professional woman. Office-ready and polished.",
      price: 320,
      comparePrice: 400,
      categoryId: women.id,
      isFeatured: true,
      tags: "women,office,blazer,set,professional,formal",
      fabric: "Ponte Roma",
      careGuide: "Dry clean recommended",
      images: PRODUCT_IMGS.office1,
      variants: makeVariants(SIZES_WOMEN, [
        { color: "Black", colorHex: "#111111" },
        { color: "Ivory", colorHex: "#FFFFF0" },
        { color: "Navy", colorHex: "#001F5B" },
      ]),
    },

    // JUMPSUITS
    {
      name: "Wide-Leg Jumpsuit",
      slug: "wide-leg-jumpsuit",
      description: "Effortless wide-leg jumpsuit that works for brunch, parties, and everything in between.",
      price: 210,
      comparePrice: 265,
      categoryId: women.id,
      isNew: true,
      tags: "jumpsuit,romper,women,wide-leg,casual",
      fabric: "Linen blend",
      careGuide: "Machine wash cold",
      images: PRODUCT_IMGS.jumpsuit1,
      variants: makeVariants(SIZES_WOMEN, [
        { color: "Black", colorHex: "#111111" },
        { color: "Rust", colorHex: "#B7410E" },
        { color: "Sage", colorHex: "#8FBC8F" },
      ]),
    },

    // SWIMWEAR
    {
      name: "Bikini Two-Piece Set",
      slug: "bikini-two-piece-set",
      description: "Vibrant bikini set perfect for beach getaways to Ada, Kokrobite, and Busua.",
      price: 145,
      comparePrice: 180,
      categoryId: women.id,
      isNew: true,
      tags: "swim,bikini,beach,women,vacation",
      images: PRODUCT_IMGS.swim1,
      variants: makeVariants(["XS", "S", "M", "L", "XL"], [
        { color: "Red", colorHex: "#D62828" },
        { color: "Teal", colorHex: "#008080" },
        { color: "Yellow", colorHex: "#FFD700" },
      ]),
    },

    // BASICS (under ₵100)
    {
      name: "Classic White T-Shirt",
      slug: "classic-white-tshirt",
      description: "The perfect basic white tee. Soft, breathable, and versatile.",
      price: 55,
      categoryId: women.id,
      tags: "basics,tshirt,white,casual,women",
      fabric: "100% Combed Cotton",
      careGuide: "Machine wash warm",
      images: PRODUCT_IMGS.basics1,
      variants: makeVariants(SIZES_WOMEN, [
        { color: "White", colorHex: "#FFFFFF" },
        { color: "Black", colorHex: "#111111" },
        { color: "Grey", colorHex: "#808080" },
      ]),
    },

    // SALE ITEM
    {
      name: "Flared Denim Mini Skirt",
      slug: "flared-denim-mini-skirt",
      description: "90s inspired flared denim mini skirt. On sale — grab yours before it sells out!",
      price: 75,
      comparePrice: 185,
      categoryId: sale.id,
      tags: "sale,skirt,denim,mini,flared,women",
      fabric: "100% Denim",
      careGuide: "Machine wash cold",
      images: PRODUCT_IMGS.jeans1,
      variants: makeVariants(["XS", "S", "M", "L", "XL"], [
        { color: "Light Wash", colorHex: "#ADD8E6" },
        { color: "Dark Wash", colorHex: "#00008B" },
      ]),
    },
  ];

  // Insert all products
  for (const p of products) {
    await prisma.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        description: p.description,
        price: p.price,
        comparePrice: p.comparePrice ?? null,
        categoryId: p.categoryId,
        isNew: p.isNew ?? false,
        isTrending: p.isTrending ?? false,
        isFeatured: p.isFeatured ?? false,
        isActive: true,
        tags: p.tags ?? "",
        fabric: p.fabric ?? null,
        careGuide: p.careGuide ?? null,
        images: {
          create: p.images.map((url, i) => ({ url, alt: p.name, position: i })),
        },
        variants: { create: p.variants },
      },
    });
  }

  console.log(`✅ ${products.length} products created`);

  // ─── COUPONS ───────────────────────────────────────────────────────────────
  await prisma.coupon.createMany({
    data: [
      { code: "LAMPSI10", type: "PERCENTAGE", value: 10, description: "10% off for new customers", isActive: true },
      { code: "GHANA20", type: "PERCENTAGE", value: 20, description: "Ghana Day 20% off", minOrder: 200, isActive: true },
      { code: "FREESHIP", type: "FIXED", value: 25, description: "Free shipping coupon", isActive: true },
      { code: "VIP50", type: "FIXED", value: 50, description: "VIP customer discount", minOrder: 300, isActive: true },
    ],
  });
  console.log("✅ Coupons created");

  // ─── BANNERS ───────────────────────────────────────────────────────────────
  await prisma.banner.createMany({
    data: [
      { title: "New Season Drop", subtitle: "Shop Women's Latest Arrivals", imageUrl: U("1469334031218-e382a71b716b", 1400, 700), link: "/shop?sort=newest", position: "hero", sortOrder: 1 },
      { title: "Sale Up to 70% Off", subtitle: "Limited time only", imageUrl: U("1483985988355-763728e1935b", 1400, 700), link: "/category/sale", position: "hero", sortOrder: 2 },
    ],
  });
  console.log("✅ Banners created");

  // ─── REVIEWS ───────────────────────────────────────────────────────────────
  const allProducts = await prisma.product.findMany({ take: 5 });
  const reviewData = [
    { name: "Abena K.", rating: 5, body: "Absolutely love this! The quality is amazing and delivery was fast. Will definitely order again!", title: "Amazing quality!" },
    { name: "Efua A.", rating: 5, body: "Perfect fit and the colour is even better in person. LAMPSI never disappoints!", title: "Love it!" },
    { name: "Kofi B.", rating: 4, body: "Great product, came in 3 days. Size runs a bit small so size up.", title: "Good buy" },
    { name: "Adjoa M.", rating: 5, body: "I wore this to my sister's wedding and got so many compliments. Highly recommend!", title: "Wedding ready!" },
    { name: "Kwame O.", rating: 4, body: "Very stylish and well made. The MoMo payment was super convenient.", title: "Stylish piece" },
  ];

  for (const product of allProducts) {
    const review = reviewData[Math.floor(Math.random() * reviewData.length)];
    await prisma.review.create({
      data: {
        productId: product.id,
        name: review.name,
        rating: review.rating,
        body: review.body,
        title: review.title,
        isApproved: true,
        isVerified: true,
      },
    });
  }
  console.log("✅ Reviews created");

  console.log("\n🎉 LAMPSI database seeded successfully!");
  console.log("📦 Products:", products.length);
  console.log("🏷️  Coupons: LAMPSI10, GHANA20, FREESHIP, VIP50");
  console.log("🔐 Admin: admin@lampsi.com / Admin@123");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
