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
      }).select("legacyId slug isActive").lean()
      : [];
    const existingByLegacyId = new Map(existing.map(product => [product.legacyId, product]));
    const existingBySlug = new Map(existing.map(product => [product.slug, product]));
    const newProducts = [];
    const productsToReactivate = [];
    let alreadyActive = 0;
    for (const product of products) {
      const existingProduct = existingByLegacyId.get(product.legacyId) || existingBySlug.get(product.slug);
      if (!existingProduct) newProducts.push(product);
      else if (existingProduct.isActive) alreadyActive += 1;
      else productsToReactivate.push(existingProduct._id);
    }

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
    const operations = [
      ...productsToReactivate.map(id => ({
        updateOne: {
          filter: { _id: id, isActive: { $ne: true } },
          update: { $set: { isActive: true } }
        }
      })),
      ...newProducts.map(product => ({
        updateOne: {
          filter: { slug: product.slug },
          update: { $setOnInsert: product },
          upsert: true
        }
      }))
    ];
    const result = operations.length
      ? await Product.bulkWrite(operations, { ordered: false })
      : { upsertedCount: 0, modifiedCount: 0 };

    const imported = result.upsertedCount || 0;
    const activated = result.modifiedCount || 0;
    res.json({
      total: parsed.rowCount,
      imported,
      activated,
      skippedDuplicates: parsed.skippedDuplicates + alreadyActive + newProducts.length - imported
    });
  } catch (error) {
    next(error);
  }
}
