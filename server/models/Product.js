import mongoose from "mongoose";
const productVariantSchema = new mongoose.Schema({
  legacyId: String,
  title: String,
  position: Number,
  sku: String,
  barcode: String,
  price: { type: Number, min: 0 },
  compareAtPrice: { type: Number, min: 0 },
  available: Boolean,
  requiresShipping: Boolean,
  taxable: Boolean,
  inventoryQuantity: { type: Number, min: 0 },
  weight: { type: Number, min: 0 },
  weightUnit: String,
  image: String,
  options: [String]
}, { _id: false });
const productOptionSchema = new mongoose.Schema({
  name: String,
  position: Number,
  values: [String]
}, { _id: false });
const productSchema = new mongoose.Schema({
  legacyId: { type: Number, index: true, sparse: true },
  name: { type: String, required: true, trim: true },
  slug: { type: String, unique: true, index: true },
  description: { type: String, default: "" },
  price: { type: Number, required: true, min: 0 },
  priceUSD: { type: Number, min: 0 },
  images: [String],
  image: { type: String, default: "" },
  category: { type: String, required: true },
  petType: { type: String, enum: ["Dog", "Cat", "Both"], default: "Both" },
  vendor: String,
  productType: String,
  tags: [String],
  sourceHandle: String,
  sourceUrl: String,
  options: [productOptionSchema],
  variants: [productVariantSchema],
  badge: String,
  bestSeller: { type: Boolean, default: false },
  stock: { type: Number, default: 0, min: 0 },
  sku: { type: String, unique: true, sparse: true },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  reviews: { type: Number, default: 0 },
  highlights: [String],
  isActive: { type: Boolean, default: true },
  isBundle: { type: Boolean, default: false },
  bundleItems: [{ product: { type: mongoose.Schema.Types.ObjectId, ref: "Product" }, quantity: { type: Number, default: 1 } }]
}, { timestamps: true });
productSchema.pre("validate",function(next){if(!this.slug&&this.name)this.slug=this.name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");next();});
export default mongoose.model("Product",productSchema);