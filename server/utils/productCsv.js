import { parse } from "csv-parse/sync";

const stockFields = ["inventory_quantity", "inventoryQuantity", "stock_quantity", "stock", "quantity"];

export function slugifyProductName(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function cleanProductName(value) {
  return value.replace(/\bpet[\s_-]*master\s*(?:tm|™)?/gi, " ").replace(/\s+/g, " ").trim();
}

function parseBoolean(value, field, rowNumber, errors) {
  if (value === true || value === 1 || value === "1" || String(value).toLowerCase() === "true") return true;
  if (value === false || value === 0 || value === "0" || String(value).toLowerCase() === "false") return false;
  errors.push({ row: rowNumber, message: `${field} must be true or false` });
  return undefined;
}

function parseNumber(value, field, rowNumber, errors, { integer = false } = {}) {
  if (value === undefined || value === null || String(value).trim() === "") return undefined;
  const text = String(value).trim();
  const number = Number(value);
  if ((typeof value !== "number" && typeof value !== "string") ||
      (typeof value === "string" && !/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) ||
      !Number.isFinite(number) || number < 0 || (integer && !Number.isInteger(number))) {
    errors.push({ row: rowNumber, message: `${field} must be a non-negative${integer ? " integer" : " number"}` });
    return undefined;
  }
  return number;
}

function parseJsonArray(value, field, rowNumber, errors) {
  if (value === undefined || String(value).trim() === "") return [];
  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    errors.push({ row: rowNumber, message: `${field} must contain valid JSON` });
    return null;
  }
  errors.push({ row: rowNumber, message: `${field} must be a JSON array` });
  return null;
}

function getExplicitStock(row, variants, rowNumber, errors) {
  for (const field of stockFields) {
    if (row[field] !== undefined && String(row[field]).trim() !== "") {
      return parseNumber(row[field], field, rowNumber, errors, { integer: true });
    }
  }

  const variantStocks = variants.filter(variant => variant && typeof variant === "object" && !Array.isArray(variant)).map(variant => {
    const field = stockFields.find(key => Object.hasOwn(variant, key) && variant[key] !== null && String(variant[key]).trim() !== "");
    return field ? parseNumber(variant[field], `variant ${field}`, rowNumber, errors, { integer: true }) : undefined;
  });
  if (variantStocks.length && variantStocks.every(quantity => quantity !== undefined)) {
    return variantStocks.reduce((total, quantity) => total + quantity, 0);
  }
  return undefined;
}

function classifyProduct(productType, tags, name) {
  const source = `${productType} ${tags.join(" ")} ${name}`.toLowerCase();
  const hasDog = /\bdog\b|\bpuppy\b|\bcanine\b/.test(source);
  const hasCat = /\bcat\b|\bkitten\b|\bfeline\b/.test(source);
  const petType = hasDog && hasCat ? "Both" : hasDog ? "Dog" : hasCat ? "Cat" : "Both";

  let category = "Accessories";
  if (/\btoy\b|\btoys\b|scratch/.test(source)) category = "Toys";
  else if (/food|feed|treat|snack|milk|nutrition|supplement|tablet|jelly|creamy/.test(source)) category = "Nutrition";
  else if (/groom|shampoo|bath|brush|nail|flea|tick|spray|ear|eye|health care|wipe|lint roller|deodorizer/.test(source)) category = "Grooming";
  else if (/bundle|combo/.test(source)) category = "Bundles";
  else if (petType === "Dog") category = "Dogs";
  else if (petType === "Cat") category = "Cats";

  return { category, petType, isBundle: category === "Bundles" };
}

function parseProductRow(row, rowNumber, defaultStock, errors) {
  const name = cleanProductName(String(row.title || ""));
  if (!name) errors.push({ row: rowNumber, message: "title is required after removing the Pet Master brand" });
  const slug = slugifyProductName(name);
  if (!slug) errors.push({ row: rowNumber, message: "title must contain at least one English letter or number" });

  const legacyId = Number(row.product_id);
  if (!/^\d+$/.test(String(row.product_id || "").trim()) || !Number.isSafeInteger(legacyId) || legacyId < 1) {
    errors.push({ row: rowNumber, message: "product_id must be a positive safe integer" });
  }

  const variants = parseJsonArray(row.variants_json, "variants_json", rowNumber, errors);
  if (variants === null || !variants.length) {
    if (variants && !variants.length) errors.push({ row: rowNumber, message: "variants_json must contain at least one variant" });
    return null;
  }

  const mappedVariants = [];
  for (const [index, variant] of variants.entries()) {
    const label = `variant ${index + 1}`;
    if (!variant || typeof variant !== "object" || Array.isArray(variant)) {
      errors.push({ row: rowNumber, message: `${label} must be an object` });
      continue;
    }
    const price = parseNumber(variant.price, `${label} price`, rowNumber, errors);
    if (price === undefined) errors.push({ row: rowNumber, message: `${label} price is required` });
    const available = variant.available === undefined ? true : parseBoolean(variant.available, `${label} available`, rowNumber, errors);
    const requiresShipping = variant.requires_shipping === undefined
      ? undefined
      : parseBoolean(variant.requires_shipping, `${label} requires_shipping`, rowNumber, errors);
    const taxable = variant.taxable === undefined
      ? undefined
      : parseBoolean(variant.taxable, `${label} taxable`, rowNumber, errors);
    const quantityField = stockFields.find(field => Object.hasOwn(variant, field) && variant[field] !== null && String(variant[field]).trim() !== "");
    const inventoryQuantity = quantityField
      ? parseNumber(variant[quantityField], `${label} ${quantityField}`, rowNumber, errors, { integer: true })
      : undefined;
    const featuredImage = typeof variant.featured_image === "object" && variant.featured_image
      ? variant.featured_image.src
      : "";
    const weight = parseNumber(variant.grams ?? variant.weight, `${label} weight`, rowNumber, errors);
    const compareAtPrice = variant.compare_at_price === null || variant.compare_at_price === ""
      ? undefined
      : parseNumber(variant.compare_at_price, `${label} compare_at_price`, rowNumber, errors);
    const options = [variant.option1, variant.option2, variant.option3].filter(value => value != null && String(value).trim()).map(String);
    mappedVariants.push({
      legacyId: variant.id == null ? undefined : String(variant.id),
      title: String(variant.title || ""),
      position: parseNumber(variant.position, `${label} position`, rowNumber, errors, { integer: true }),
      sku: String(variant.sku || "").trim() || undefined,
      barcode: String(variant.barcode || "").trim() || undefined,
      price,
      compareAtPrice,
      available,
      requiresShipping,
      taxable,
      inventoryQuantity,
      weight,
      weightUnit: variant.grams != null ? "g" : String(variant.weight_unit || ""),
      image: typeof featuredImage === "string" ? featuredImage.trim() : "",
      options
    });
  }

  const options = parseJsonArray(row.options_json, "options_json", rowNumber, errors);
  if (options === null) return null;
  const mappedOptions = [];
  for (const [index, option] of options.entries()) {
    if (!option || typeof option !== "object" || Array.isArray(option) || !Array.isArray(option.values)) {
      errors.push({ row: rowNumber, message: `option ${index + 1} must have a values array` });
      continue;
    }
    mappedOptions.push({
      name: String(option.name || ""),
      position: parseNumber(option.position, `option ${index + 1} position`, rowNumber, errors, { integer: true }),
      values: option.values.map(String)
    });
  }

  const tags = String(row.tags || "").split(",").map(tag => tag.trim()).filter(Boolean);
  const productType = String(row.product_type || "").trim();
  const { category, petType, isBundle } = classifyProduct(productType, tags, name);
  const imageUrls = String(row.image_urls || "").split("|").map(url => url.trim()).filter(Boolean);
  const images = [...new Set([...imageUrls, ...mappedVariants.map(variant => variant.image).filter(Boolean)])];
  for (const image of images) {
    let url;
    try {
      url = new URL(image);
    } catch {
      errors.push({ row: rowNumber, message: `image URL is invalid: ${image}` });
      continue;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      errors.push({ row: rowNumber, message: `image URL must use HTTP or HTTPS: ${image}` });
    }
  }

  let sourceUrl = "";
  if (String(row.product_url || "").trim()) {
    try {
      const url = new URL(row.product_url);
      if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("invalid protocol");
      sourceUrl = url.toString();
    } catch {
      errors.push({ row: rowNumber, message: "product_url must be an HTTP or HTTPS URL" });
    }
  }

  const explicitStock = getExplicitStock(row, variants, rowNumber, errors);
  const availablePrices = mappedVariants.filter(variant => variant.available).map(variant => variant.price).filter(Number.isFinite);
  const allPrices = mappedVariants.map(variant => variant.price).filter(Number.isFinite);
  const price = Math.min(...(availablePrices.length ? availablePrices : allPrices));
  const hasAvailableVariant = mappedVariants.some(variant => variant.available);

  return {
    legacyId,
    name,
    slug,
    description: String(row.description || "").trim(),
    price,
    images,
    image: images[0] || "",
    category,
    petType,
    vendor: String(row.vendor_brand || "").trim(),
    productType,
    tags,
    sourceHandle: String(row.handle || "").trim(),
    sourceUrl,
    options: mappedOptions,
    variants: mappedVariants,
    stock: explicitStock ?? (hasAvailableVariant ? defaultStock : 0),
    isActive: Boolean(String(row.published_at || "").trim()),
    isBundle,
    bestSeller: false,
    rating: 0,
    reviews: 0,
    highlights: []
  };
}

export function parseProductCsv(buffer, defaultStock = 5) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("The uploaded CSV file is empty");
  }
  if (!Number.isInteger(defaultStock) || defaultStock < 0 || defaultStock > 1000000) {
    throw new Error("Stock fallback must be a whole number from 0 to 1,000,000");
  }

  const errors = [];
  let records;
  try {
    records = parse(buffer, {
      bom: true,
      columns: headers => {
        const normalized = headers.map(header => String(header).trim().toLowerCase());
        if (new Set(normalized).size !== normalized.length) throw new Error("CSV contains duplicate column names");
        return normalized;
      },
      skip_empty_lines: true,
      trim: true,
      max_record_size: 1024 * 1024
    });
  } catch (error) {
    throw new Error(`Invalid CSV: ${error.message}`);
  }
  if (!records.length) throw new Error("The CSV file contains no product rows");

  const requiredHeaders = ["product_id", "title", "variants_json"];
  const headers = new Set(Object.keys(records[0]));
  const missingHeaders = requiredHeaders.filter(header => !headers.has(header));
  if (missingHeaders.length) throw new Error(`CSV is missing required columns: ${missingHeaders.join(", ")}`);

  const products = [];
  const seenIds = new Set();
  const seenSlugs = new Set();
  let skippedDuplicates = 0;
  records.forEach((row, index) => {
    const rowNumber = index + 2;
    const rowErrors = [];
    const product = parseProductRow(row, rowNumber, defaultStock, rowErrors);
    errors.push(...rowErrors);
    if (!product || rowErrors.length) return;
    if (seenIds.has(product.legacyId) || seenSlugs.has(product.slug)) {
      skippedDuplicates += 1;
      return;
    }
    seenIds.add(product.legacyId);
    seenSlugs.add(product.slug);
    products.push(product);
  });

  return { products, skippedDuplicates, errors, rowCount: records.length };
}
