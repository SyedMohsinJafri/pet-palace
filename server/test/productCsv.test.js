import test from "node:test";
import assert from "node:assert/strict";
import { parseProductCsv } from "../utils/productCsv.js";

function csvCell(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function row({ id = "101", title = "Pet Master™ Cat Fountain", variants, options = [], images = "https://cdn.example.com/one.jpg | https://cdn.example.com/two.jpg", description = 'Fresh water, "quietly", all day\nEasy to clean.', publishedAt = "2025-01-01", extra = "" } = {}) {
  return [
    id,
    title,
    "Pet Master",
    "Water Fountain",
    "Cat Water Fountain, new",
    description,
    "cat-fountain",
    "https://shop.example.com/products/cat-fountain",
    publishedAt,
    images,
    JSON.stringify(options),
    JSON.stringify(variants),
    extra
  ].map(csvCell).join(",");
}

const headers = [
  "product_id", "title", "vendor_brand", "product_type", "tags", "description",
  "handle", "product_url", "published_at", "image_urls", "options_json", "variants_json", "stock"
].join(",");

test("parses quoted multiline CSV and preserves variants, images, and source fields", () => {
  const variants = [
    { id: 501, title: "Small", price: "1200.00", compare_at_price: "1500.00", available: true, sku: "FOUNTAIN-S", option1: "Small" },
    { id: 502, title: "Large", price: "1800.00", available: false, sku: "FOUNTAIN-L", option1: "Large" }
  ];
  const csv = Buffer.from(`${headers}\n${row({ variants, options: [{ name: "Size", position: 1, values: ["Small", "Large"] }] })}`);
  const result = parseProductCsv(csv);

  assert.equal(result.errors.length, 0);
  assert.equal(result.products.length, 1);
  assert.equal(result.products[0].name, "Cat Fountain");
  assert.equal(result.products[0].price, 1200);
  assert.equal(result.products[0].stock, 5);
  assert.equal(result.products[0].isActive, true);
  assert.equal(result.products[0].petType, "Cat");
  assert.equal(result.products[0].category, "Cats");
  assert.equal(result.products[0].description, 'Fresh water, "quietly", all day\nEasy to clean.');
  assert.deepEqual(result.products[0].images, ["https://cdn.example.com/one.jpg", "https://cdn.example.com/two.jpg"]);
  assert.deepEqual(result.products[0].variants.map(variant => variant.price), [1200, 1800]);
  assert.deepEqual(result.products[0].options[0].values, ["Small", "Large"]);
});

test("imports products as active when the published date is blank", () => {
  const csv = Buffer.from(`${headers}\n${row({ publishedAt: "", variants: [{ price: "1200", available: true }] })}`);
  const result = parseProductCsv(csv);

  assert.equal(result.errors.length, 0);
  assert.equal(result.products[0].isActive, true);
});

test("uses explicit stock, chooses an available base price, and skips duplicate IDs or slugs", () => {
  const variants = [
    { id: 1, price: "300", available: true },
    { id: 2, price: "100", available: false }
  ];
  const csv = Buffer.from([
    headers,
    row({ variants, extra: "12" }),
    row({ id: "102", title: "Pet Master Cat Fountain", variants }),
    row({ id: "103", title: "Different Name", variants })
  ].join("\n"));
  const result = parseProductCsv(csv);

  assert.equal(result.errors.length, 0);
  assert.equal(result.products.length, 2);
  assert.equal(result.products[0].stock, 12);
  assert.equal(result.products[0].price, 300);
  assert.equal(result.skippedDuplicates, 1);
});

test("reports invalid rows so callers can reject the entire import", () => {
  const csv = Buffer.from([
    headers,
    row({ id: "not-an-id", variants: [{ price: "NaN", available: "maybe" }], images: "javascript:alert(1)" }),
    row({ id: "104", variants: [null] })
  ].join("\n"));
  const result = parseProductCsv(csv);

  assert.equal(result.products.length, 0);
  assert.ok(result.errors.some(error => error.message.includes("product_id")));
  assert.ok(result.errors.some(error => error.message.includes("price")));
  assert.ok(result.errors.some(error => error.message.includes("available")));
  assert.ok(result.errors.some(error => error.message.includes("HTTP or HTTPS")));
  assert.ok(result.errors.some(error => error.message.includes("variant 1 must be an object")));
});
