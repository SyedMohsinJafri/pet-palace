import Product from "../models/Product.js";
import { parseProductCsv } from "../utils/productCsv.js";

export async function importProducts(req, res, next) {
  try {
    if (!req.file) return res.status(400).json({ message: "Choose a CSV file to import" });

    const defaultStock = req.body.defaultStock === undefined || req.body.defaultStock === ""
      ? 5
      : Number(req.body.defaultStock);
    if (!Number.isInteger(defaultStock) || defaultStock < 0 || defaultStock > 1000000) {
      return res.status(400).json({ message: "Stock fallback must be a whole number from 0 to 1,000,000" });
    }

    const parsed = parseProductCsv(req.file.buffer, defaultStock);
    if (parsed.errors.length) {
      return res.status(400).json({
        message: "CSV validation failed; no products were imported",
        errorCount: parsed.errors.length,
        errors: parsed.errors.slice(0, 25)
      });
    }

    const products = parsed.products;
    const existing = products.length
      ? await Product.find({
        $or: [
          { legacyId: { $in: products.map(product => product.legacyId) } },
          { slug: { $in: products.map(product => product.slug) } }
        ]
      }).select("legacyId slug").lean()
      : [];
    const existingIds = new Set(existing.map(product => product.legacyId).filter(id => id != null));
    const existingSlugs = new Set(existing.map(product => product.slug));
    const newProducts = products.filter(product => !existingIds.has(product.legacyId) && !existingSlugs.has(product.slug));

    const validationResults = await Promise.all(newProducts.map(async product => {
      try {
        await new Product(product).validate();
        return null;
      } catch (error) {
        return { product: product.name, message: error.message };
      }
    }));
    const validationErrors = validationResults.filter(Boolean);
    if (validationErrors.length) {
      return res.status(400).json({
        message: "Product schema validation failed; no products were imported",
        errorCount: validationErrors.length,
        errors: validationErrors.slice(0, 25)
      });
    }
    const result = newProducts.length
      ? await Product.bulkWrite(newProducts.map(product => ({
        updateOne: {
          filter: { slug: product.slug },
          update: { $setOnInsert: product },
          upsert: true
        }
      })), { ordered: false })
      : { upsertedCount: 0 };

    const imported = result.upsertedCount || 0;
    res.json({
      total: parsed.rowCount,
      imported,
      skippedDuplicates: parsed.skippedDuplicates + products.length - newProducts.length + newProducts.length - imported
    });
  } catch (error) {
    next(error);
  }
}
