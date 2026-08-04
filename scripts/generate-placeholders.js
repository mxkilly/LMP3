#!/usr/bin/env node
/**
 * LAMPSI — Local Placeholder Image Generator
 * Generates branded SVG placeholder images for products, categories, and payment badges.
 * Run: node scripts/generate-placeholders.js
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const OUT = {
  products:   path.join(ROOT, "public", "products"),
  categories: path.join(ROOT, "public", "categories"),
  payments:   path.join(ROOT, "public", "payments"),
  banners:    path.join(ROOT, "public", "banners"),
};
for (const d of Object.values(OUT)) fs.mkdirSync(d, { recursive: true });

// ─── SILHOUETTE PATH GENERATORS ──────────────────────────────────────────────
function sil(name, f, o) {
  const S = {
    dress: () => [
      `<path d="M165 95 Q200 68 235 95 L272 165 L250 180 L250 402 L150 402 L150 180 L128 165 Z" fill="${f}" fill-opacity="${o}"/>`,
      `<ellipse cx="200" cy="73" rx="18" ry="10" fill="${f}" fill-opacity="${o * 0.5}"/>`,
    ].join(""),
    bag: () => [
      `<path d="M143 200 L257 200 C269 200 280 211 280 223 L280 378 C280 390 269 400 257 400 L143 400 C131 400 120 390 120 378 L120 223 C120 211 131 200 143 200 Z" fill="${f}" fill-opacity="${o}"/>`,
      `<path d="M167 200 L167 162 C167 138 233 138 233 162 L233 200" fill="none" stroke="${f}" stroke-width="3" stroke-opacity="${Math.min(o * 1.3, 1)}" stroke-linecap="round"/>`,
      `<rect x="182" y="278" width="36" height="26" rx="13" fill="${f}" fill-opacity="${o * 0.5}"/>`,
    ].join(""),
    top: () => [
      `<path d="M148 92 L200 112 L252 92 L300 148 L268 172 L262 172 L262 382 L138 382 L138 172 L132 172 L100 148 Z" fill="${f}" fill-opacity="${o}"/>`,
      `<path d="M192 92 L200 112 L208 92" fill="none" stroke="${f}" stroke-width="2" stroke-opacity="${o * 0.7}" stroke-linecap="round"/>`,
    ].join(""),
    bottoms: () =>
      `<path d="M138 112 L262 112 L275 248 L242 405 L218 405 L200 318 L182 405 L158 405 L125 248 Z" fill="${f}" fill-opacity="${o}"/>`,
    shoe: () => [
      `<path d="M92 305 L138 195 C151 170 173 160 200 160 L252 160 C272 160 285 174 285 192 L285 218 L315 240 C336 253 342 275 330 293 L310 303 L270 308 Z" fill="${f}" fill-opacity="${o * 1.1}"/>`,
      `<rect x="92" y="302" width="240" height="22" rx="4" fill="${f}" fill-opacity="${o * 0.7}"/>`,
    ].join(""),
    mens: () => [
      `<path d="M148 88 L200 110 L252 88 L304 150 L270 175 L264 175 L264 390 L136 390 L136 175 L130 175 L96 150 Z" fill="${f}" fill-opacity="${o}"/>`,
      `<path d="M191 88 L200 110 L209 88" fill="none" stroke="${f}" stroke-width="2.5" stroke-opacity="${o * 0.6}" stroke-linecap="round"/>`,
      `<rect x="192" y="150" width="16" height="40" rx="2" fill="${f}" fill-opacity="${o * 0.35}"/>`,
    ].join(""),
    kids: () => [
      `<path d="M175 108 Q200 85 225 108 L255 162 L238 175 L238 378 L162 378 L162 175 L145 162 Z" fill="${f}" fill-opacity="${o}"/>`,
      `<ellipse cx="200" cy="90" rx="14" ry="8" fill="${f}" fill-opacity="${o * 0.45}"/>`,
    ].join(""),
    set: () => [
      `<path d="M164 80 Q200 58 236 80 L265 128 L242 142 L242 218 L158 218 L158 142 L135 128 Z" fill="${f}" fill-opacity="${o}"/>`,
      `<path d="M138 236 L262 236 L274 368 L238 418 L218 418 L200 372 L182 418 L162 418 L126 368 Z" fill="${f}" fill-opacity="${o * 0.85}"/>`,
    ].join(""),
    ankara: () => [
      `<path d="M165 95 Q200 70 235 95 L272 165 L250 180 L250 402 L150 402 L150 180 L128 165 Z" fill="${f}" fill-opacity="${o * 0.85}"/>`,
      `<line x1="150" y1="225" x2="250" y2="225" stroke="${f}" stroke-width="1.8" stroke-opacity="${o * 1.1}"/>`,
      `<line x1="150" y1="268" x2="250" y2="268" stroke="${f}" stroke-width="1.8" stroke-opacity="${o * 1.1}"/>`,
      `<line x1="150" y1="311" x2="250" y2="311" stroke="${f}" stroke-width="1.8" stroke-opacity="${o * 1.1}"/>`,
      `<line x1="150" y1="354" x2="250" y2="354" stroke="${f}" stroke-width="1.8" stroke-opacity="${o * 1.1}"/>`,
    ].join(""),
    kente: () => [
      `<rect x="148" y="82" width="104" height="16" fill="${f}" fill-opacity="${o * 1.2}"/>`,
      `<rect x="148" y="105" width="104" height="7" fill="${f}" fill-opacity="${o * 0.55}"/>`,
      `<rect x="148" y="119" width="104" height="22" fill="${f}" fill-opacity="${o * 1.0}"/>`,
      `<rect x="148" y="148" width="104" height="7" fill="${f}" fill-opacity="${o * 0.45}"/>`,
      `<rect x="148" y="162" width="104" height="16" fill="${f}" fill-opacity="${o * 1.2}"/>`,
      `<rect x="148" y="185" width="104" height="7" fill="${f}" fill-opacity="${o * 0.55}"/>`,
      `<path d="M152 200 L248 200 L256 402 L144 402 Z" fill="${f}" fill-opacity="${o * 0.7}"/>`,
    ].join(""),
    party: () => [
      `<path d="M168 88 Q200 64 232 88 L265 150 L246 165 L250 402 L150 402 L154 165 L135 150 Z" fill="${f}" fill-opacity="${o * 1.1}"/>`,
      `<circle cx="200" cy="58" r="24" fill="${f}" fill-opacity="${o * 0.55}"/>`,
      `<ellipse cx="200" cy="210" rx="45" ry="6" fill="${f}" fill-opacity="${o * 0.3}"/>`,
    ].join(""),
    jumpsuit: () =>
      `<path d="M154 82 Q200 58 246 82 L275 130 L250 148 L262 270 L272 408 L230 408 L200 320 L170 408 L128 408 L138 270 L150 148 L125 130 Z" fill="${f}" fill-opacity="${o}"/>`,
    office: () => [
      `<path d="M148 88 L200 110 L252 88 L304 150 L270 175 L264 175 L264 390 L136 390 L136 175 L130 175 L96 150 Z" fill="${f}" fill-opacity="${o}"/>`,
      `<line x1="200" y1="110" x2="200" y2="390" stroke="${f}" stroke-width="1.5" stroke-opacity="${o * 0.7}"/>`,
      `<path d="M200 120 L186 155 L200 178 L214 155 Z" fill="${f}" fill-opacity="${o * 0.5}"/>`,
    ].join(""),
    swim: () => [
      `<path d="M157 118 Q200 94 243 118 L254 205 L200 232 L146 205 Z" fill="${f}" fill-opacity="${o * 1.1}"/>`,
      `<rect x="178" y="246" width="44" height="90" rx="6" fill="${f}" fill-opacity="${o * 0.95}"/>`,
    ].join(""),
    basics: () =>
      `<path d="M148 92 L200 112 L252 92 L300 148 L268 172 L262 172 L262 382 L138 382 L138 172 L132 172 L100 148 Z" fill="${f}" fill-opacity="${o * 0.7}"/>`,
  };
  return (S[name] || S.dress)();
}

// ─── SVG BUILDER ─────────────────────────────────────────────────────────────
function productSVG(bgHex, silName, label) {
  const r = parseInt(bgHex.slice(0, 2), 16);
  const g = parseInt(bgHex.slice(2, 4), 16);
  const b = parseInt(bgHex.slice(4, 6), 16);
  const lum = (r * 299 + g * 587 + b * 114) / 1000;
  const light = lum > 175;

  const silFill = light ? "#0C0A09" : "white";
  const silOp   = light ? 0.1       : 0.18;
  const textFg  = light ? "rgba(0,0,0,0.42)"  : "rgba(255,255,255,0.55)";
  const subFg   = light ? "rgba(0,0,0,0.30)"  : "rgba(255,255,255,0.38)";
  const pat     = light ? "black" : "white";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="400" height="500" viewBox="0 0 400 500" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <pattern id="p" width="32" height="32" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="32" stroke="${pat}" stroke-width="0.6" stroke-opacity="0.05"/>
    </pattern>
  </defs>
  <rect width="400" height="500" fill="#${bgHex}"/>
  <rect width="400" height="500" fill="url(#p)"/>
  ${sil(silName, silFill, silOp)}
  <rect x="0" y="444" width="400" height="56" fill="rgba(0,0,0,0.2)"/>
  <line x1="158" y1="460" x2="242" y2="460" stroke="${textFg}" stroke-width="0.8"/>
  <text x="200" y="476" font-family="'Helvetica Neue',Helvetica,Arial,sans-serif" font-size="10" font-weight="700" fill="${textFg}" text-anchor="middle" letter-spacing="5">LAMPSI</text>
  <text x="200" y="492" font-family="'Helvetica Neue',Helvetica,Arial,sans-serif" font-size="7.5" fill="${subFg}" text-anchor="middle" letter-spacing="2.5">${label}</text>
</svg>`;
}

// ─── PRODUCT IMAGE MANIFEST ───────────────────────────────────────────────────
// [key, silhouette, hex1, hex2, label]
const PRODUCTS = [
  ["dress1",    "dress",    "E8C9E0", "D4A8C7", "MIDI DRESS"],
  ["dress2",    "dress",    "F5C2A0", "F0A880", "WRAP DRESS"],
  ["dress3",    "dress",    "A8D8EA", "88C4DB", "MAXI DRESS"],
  ["set1",      "set",      "D4E8A8", "B8D480", "COORD SET"],
  ["set2",      "set",      "FFE4B5", "FFCC80", "TWO PIECE"],
  ["top1",      "top",      "FFB3BA", "FF8A95", "BODYSUIT"],
  ["top2",      "top",      "BAFFC9", "80FFB2", "CROP TOP"],
  ["jeans1",    "bottoms",  "B3C8FF", "80A8FF", "HIGH WAIST"],
  ["jeans2",    "bottoms",  "9BB3FF", "6B8FFF", "STRAIGHT"],
  ["ankara1",   "ankara",   "FF8C00", "E67E00", "ANKARA DRESS"],
  ["ankara2",   "ankara",   "FFB347", "FFA020", "ANKARA SET"],
  ["kente1",    "kente",    "DAA520", "B8860B", "KENTE GOWN"],
  ["mens1",     "mens",     "708090", "606878", "CHINOS"],
  ["mens2",     "mens",     "4A4A4A", "3A3A3A", "POLO SHIRT"],
  ["mens3",     "mens",     "5C7A9B", "4A6A8A", "KAFTAN"],
  ["curve1",    "dress",    "D4B5C8", "C4A0B8", "PLUS DRESS"],
  ["curve2",    "set",      "E8C4D8", "D8A8C0", "CURVE SET"],
  ["kids1",     "kids",     "A8E6CF", "80D4B0", "KIDS DRESS"],
  ["kids2",     "kids",     "FFD3B6", "FFC090", "KIDS SET"],
  ["shoes1",    "shoe",     "C0A080", "A88860", "HEELS"],
  ["shoes2",    "shoe",     "E0C0A0", "C8A080", "SANDALS"],
  ["shoes3",    "shoe",     "808080", "606060", "SNEAKERS"],
  ["bag1",      "bag",      "B8945A", "987A40", "HANDBAG"],
  ["bag2",      "bag",      "D4A56A", "B88850", "CLUTCH"],
  ["party1",    "party",    "C41E3A", "A01828", "PARTY DRESS"],
  ["party2",    "party",    "8B008B", "700070", "SEQUIN TOP"],
  ["office1",   "office",   "2F4F4F", "1F3F3F", "BLAZER SET"],
  ["jumpsuit1", "jumpsuit", "708090", "506070", "JUMPSUIT"],
  ["swim1",     "swim",     "00BFFF", "009FDF", "BIKINI"],
  ["basics1",   "basics",   "E8E8E8", "D0D0D0", "WHITE TEE"],
];

// ─── CATEGORY IMAGE MANIFEST ──────────────────────────────────────────────────
// [slug, silhouette, hex, label]
const CATEGORIES = [
  ["women",           "dress",    "C9A84C", "WOMEN"],
  ["men",             "mens",     "1A1A2E", "MEN"],
  ["curve-plus",      "dress",    "D62828", "CURVE+"],
  ["kids",            "kids",     "4CAF50", "KIDS"],
  ["shoes",           "shoe",     "795548", "SHOES"],
  ["bags",            "bag",      "607D8B", "BAGS"],
  ["dresses",         "dress",    "E91E63", "DRESSES"],
  ["ankara-inspired", "ankara",   "FF5722", "ANKARA"],
  ["kente-inspired",  "kente",    "B8860B", "KENTE"],
  ["sale",            "party",    "D62828", "SALE"],
  ["new-arrivals",    "top",      "1565C0", "NEW IN"],
  ["accessories",     "bag",      "7B1FA2", "ACCESSORIES"],
];

// ─── GENERATE PRODUCT IMAGES ─────────────────────────────────────────────────
let written = 0;
for (const [key, silName, hex1, hex2, label] of PRODUCTS) {
  const f1 = path.join(OUT.products, `${key}-1.svg`);
  const f2 = path.join(OUT.products, `${key}-2.svg`);
  fs.writeFileSync(f1, productSVG(hex1, silName, label));
  fs.writeFileSync(f2, productSVG(hex2, silName, `${label} ALT`));
  written += 2;
}
console.log(`✅ ${written} product SVGs generated`);

// ─── GENERATE CATEGORY IMAGES ────────────────────────────────────────────────
written = 0;
for (const [slug, silName, hex, label] of CATEGORIES) {
  const f = path.join(OUT.categories, `${slug}.svg`);
  fs.writeFileSync(f, productSVG(hex, silName, label));
  written++;
}
console.log(`✅ ${written} category SVGs generated`);

// ─── GENERATE PAYMENT BADGE SVGs ─────────────────────────────────────────────
function paymentSVG(bgColor, textColor, label, sublabel, dotColor) {
  const hasLogo = Boolean(dotColor);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="120" height="44" viewBox="0 0 120 44" xmlns="http://www.w3.org/2000/svg">
  <rect width="120" height="44" rx="5" fill="${bgColor}"/>
  <rect x="0.5" y="0.5" width="119" height="43" rx="4.5" fill="none" stroke="${textColor}" stroke-opacity="0.2"/>
  ${hasLogo ? `<circle cx="18" cy="22" r="10" fill="${dotColor}"/><text x="18" y="26" font-family="'Helvetica Neue',Helvetica,Arial,sans-serif" font-size="8" font-weight="900" fill="${bgColor}" text-anchor="middle">${label.charAt(0)}</text>` : ""}
  <text x="${hasLogo ? 62 : 60}" y="${sublabel ? "17" : "26"}" font-family="'Helvetica Neue',Helvetica,Arial,sans-serif" font-size="${sublabel ? "10" : "9"}" font-weight="800" fill="${textColor}" text-anchor="middle" letter-spacing="0.5">${label}</text>
  ${sublabel ? `<text x="${hasLogo ? 62 : 60}" y="31" font-family="'Helvetica Neue',Helvetica,Arial,sans-serif" font-size="8" font-weight="500" fill="${textColor}" fill-opacity="0.75" text-anchor="middle" letter-spacing="0.3">${sublabel}</text>` : ""}
</svg>`;
}

const PAYMENTS = [
  ["mtn-momo",   paymentSVG("#FFCB05", "#111111", "MTN",     "MoMo",           "#111111")],
  ["telecel",    paymentSVG("#E30613", "#FFFFFF",  "Telecel", "Cash",            "#FFFFFF")],
  ["airtel",     paymentSVG("#D90000", "#FFFFFF",  "AirtelTigo", "Money",        "#FFFFFF")],
  ["card",       paymentSVG("#1C1917", "#FFFFFF",  "CARD",    "Visa · Mastercard","")],
  ["delivery",   paymentSVG("#15803D", "#FFFFFF",  "PAY ON",  "DELIVERY",        "")],
];

for (const [name, svg] of PAYMENTS) {
  fs.writeFileSync(path.join(OUT.payments, `${name}.svg`), svg);
}
console.log(`✅ ${PAYMENTS.length} payment badge SVGs generated`);

// ─── GENERATE HERO BANNER SVGs ────────────────────────────────────────────────
// 1400x700 editorial fashion banner backgrounds for the homepage carousel
function heroBannerSVG(bg1, bg2, accentColor, patternType, label) {
  const patterns = {
    diagonal: `
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
    <pattern id="pat" width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <line x1="0" y1="0" x2="0" y2="60" stroke="white" stroke-width="0.8" stroke-opacity="0.06"/>
    </pattern>
  </defs>
  <rect width="1400" height="700" fill="url(#bg)"/>
  <rect width="1400" height="700" fill="url(#pat)"/>`,
    geometric: `
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="60%" y2="100%">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
  </defs>
  <rect width="1400" height="700" fill="url(#bg)"/>
  <circle cx="1100" cy="150" r="280" fill="white" fill-opacity="0.04"/>
  <circle cx="1050" cy="600" r="180" fill="white" fill-opacity="0.03"/>
  <circle cx="1250" cy="350" r="120" fill="${accentColor}" fill-opacity="0.08"/>
  <rect x="900" y="0" width="2" height="700" fill="white" fill-opacity="0.05"/>
  <rect x="1050" y="0" width="1" height="700" fill="white" fill-opacity="0.04"/>`,
    ankara: `
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bg1}"/>
      <stop offset="100%" stop-color="${bg2}"/>
    </linearGradient>
  </defs>
  <rect width="1400" height="700" fill="url(#bg)"/>
  <rect x="0" y="0" width="1400" height="80" fill="${accentColor}" fill-opacity="0.15"/>
  <rect x="0" y="100" width="1400" height="40" fill="white" fill-opacity="0.06"/>
  <rect x="0" y="160" width="1400" height="120" fill="${accentColor}" fill-opacity="0.12"/>
  <rect x="0" y="300" width="1400" height="30" fill="white" fill-opacity="0.05"/>
  <rect x="0" y="350" width="1400" height="80" fill="${accentColor}" fill-opacity="0.1"/>
  <rect x="0" y="450" width="1400" height="40" fill="white" fill-opacity="0.06"/>
  <rect x="0" y="510" width="1400" height="100" fill="${accentColor}" fill-opacity="0.12"/>
  <rect x="0" y="630" width="1400" height="70" fill="white" fill-opacity="0.05"/>`,
  };

  const content = patterns[patternType] || patterns.diagonal;

  // Large fashion silhouette on the right side
  const silhouette = `
  <g transform="translate(1050, 50) scale(2.2)" opacity="0.08" fill="white">
    <path d="M65 45 Q100 25 135 45 L158 95 L140 108 L140 290 L60 290 L60 108 L42 95 Z"/>
  </g>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1400" height="700" viewBox="0 0 1400 700" xmlns="http://www.w3.org/2000/svg">
  ${content}
  ${silhouette}
  <rect x="0" y="0" width="1400" height="700" fill="rgba(0,0,0,0.12)"/>
  <text x="700" y="660" font-family="'Helvetica Neue',Helvetica,Arial,sans-serif" font-size="11" font-weight="700" fill="rgba(255,255,255,0.2)" text-anchor="middle" letter-spacing="8">${label}</text>
</svg>`;
}

const BANNERS = [
  ["hero-1", heroBannerSVG("#2D1B00", "#0D0800", "#C9A84C", "geometric", "LAMPSI — NEW SEASON")],
  ["hero-2", heroBannerSVG("#0A0A14", "#1A0A1A", "#D62828", "geometric", "LAMPSI — TRENDING NOW")],
  ["hero-3", heroBannerSVG("#3D1500", "#1A0800", "#FF8C00", "ankara",    "LAMPSI — ANKARA & KENTE")],
  ["promo-gold", heroBannerSVG("#C9A84C", "#A07C2A", "#111111", "diagonal", "LAMPSI — FLASH SALE")],
  ["promo-dark", heroBannerSVG("#111111", "#0A0A0A", "#C9A84C", "diagonal", "LAMPSI — UNDER GH₵100")],
];

for (const [name, svg] of BANNERS) {
  fs.writeFileSync(path.join(OUT.banners, `${name}.svg`), svg);
}
console.log(`✅ ${BANNERS.length} hero banner SVGs generated`);
console.log("🎨 All LAMPSI placeholder assets generated successfully!");
