import mongoose from "mongoose";
import Product from "../models/Product.js";
import Review from "../models/Review.js";

async function addReviewStats(products) {
  const ids = products.map(product => product._id);
  const reviews = ids.length
    ? await Review.find({ product: { $in: ids }, isApproved: true }).select("product rating").lean()
    : [];
  const stats = new Map();
  for (const review of reviews) {
    const key = String(review.product);
    const current = stats.get(key) || { count: 0, total: 0 };
    current.count += 1;
    current.total += review.rating;
    stats.set(key, current);
  }
  return products.map(product => {
    const document = product.toObject();
    const stat = stats.get(String(product._id));
    document.reviews = stat?.count || 0;
    document.rating = stat ? Number((stat.total / stat.count).toFixed(1)) : 0;
    return document;
  });
}

export async function listProducts(req,res,next){try{const q={isActive:true};if(req.query.category)q.category=req.query.category;if(req.query.petType)q.petType={$in:[req.query.petType,"Both"]};if(req.query.search)q.name={$regex:req.query.search,$options:"i"};if(req.query.min||req.query.max)q.price={...(req.query.min?{$gte:Number(req.query.min)}:{}),...(req.query.max?{$lte:Number(req.query.max)}:{})};const sort=req.query.sort==="price-low"?"price":req.query.sort==="price-high"?"-price":"-createdAt";const products=await Product.find(q).sort(sort);res.json({products:await addReviewStats(products)});}catch(e){next(e);}}
export async function getProduct(req,res,next){try{const p=await Product.findById(req.params.id);if(!p||!p.isActive)return res.status(404).json({message:"Product not found"});res.json({product:(await addReviewStats([p]))[0]});}catch(e){next(e);}}
function formatReview(review) {
  return {
    id: review._id,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt,
    customerName: review.user?.name || review.customerName || "Customer",
    productName: review.product?.name || "Product",
    productId: review.product?._id || review.product || null,
    isApproved: review.isApproved
  };
}

export async function listReviews(req, res, next) {
  try {
    const reviews = await Review.find({ isApproved: true })
      .populate("user", "name")
      .populate("product", "name")
      .sort("-createdAt")
      .limit(50)
      .lean();
    res.json({ reviews: reviews.map(formatReview) });
  } catch (error) {
    next(error);
  }
}

export async function listAdminReviews(req, res, next) {
  try {
    const reviews = await Review.find()
      .populate("user", "name")
      .populate("product", "name")
      .sort("-createdAt")
      .lean();
    res.json({ reviews: reviews.map(formatReview) });
  } catch (error) {
    next(error);
  }
}

export async function createAdminReview(req, res, next) {
  try {
    const { productId } = req.body;
    const customerName = String(req.body.customerName || "").trim();
    const comment = String(req.body.comment || "").trim();
    const rating = Number(req.body.rating);
    if (!mongoose.isValidObjectId(productId)) return res.status(400).json({ message: "Select a valid product" });
    if (!customerName || customerName.length > 80) return res.status(400).json({ message: "Reviewer name is required and must be 80 characters or fewer" });
    if (!comment || comment.length > 1200) return res.status(400).json({ message: "Review comment is required and must be 1,200 characters or fewer" });
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ message: "Rating must be a whole number from 1 to 5" });

    const product = await Product.findOne({ _id: productId, isActive: true });
    if (!product) return res.status(404).json({ message: "Active product not found" });
    const review = await Review.create({
      product: product._id,
      customerName,
      rating,
      comment,
      createdBy: req.user._id,
      isApproved: true
    });
    res.status(201).json({ review });
  } catch (error) {
    next(error);
  }
}

export async function deleteAdminReview(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid review ID" });
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) return res.status(404).json({ message: "Review not found" });
    res.json({ message: "Review deleted" });
  } catch (error) {
    next(error);
  }
}

function normalizeProduct(body,files=[],existingProduct=null){const uploadedImages=files.map(file=>file.url||`/uploads/${file.filename}`);const requestedImage=String(body.image||"").trim();const primaryImage=requestedImage||existingProduct?.image||existingProduct?.images?.[0]||uploadedImages[0]||"";const existingImages=existingProduct?[...(existingProduct.images||[]),existingProduct.image]:[];const data={...body,image:primaryImage,images:[...new Set([primaryImage,...existingImages,...uploadedImages].filter(Boolean))]};for(const key of ["price","priceUSD","stock","rating","reviews"]){if(data[key]!==undefined&&data[key]!==""&&data[key]!==null)data[key]=Number(data[key]);}for(const key of ["bestSeller","isActive","isBundle"]){if(typeof data[key]==="string")data[key]=data[key].toLowerCase()==="true";}delete data.role;delete data._id;delete data.legacyId;return data;}
function getUploadedImages(files){return [...(files?.images||[]),...(files?.image||[])];}
export async function createProduct(req,res,next){try{const p=await Product.create(normalizeProduct(req.body,getUploadedImages(req.files)));res.status(201).json({product:p});}catch(e){next(e);}}
export async function updateProduct(req,res,next){try{const p=await Product.findById(req.params.id);if(!p)return res.status(404).json({message:"Product not found"});p.set(normalizeProduct(req.body,getUploadedImages(req.files),p));await p.save();res.json({product:p});}catch(e){next(e);}}
export async function deleteProduct(req,res,next){try{const p=await Product.findByIdAndDelete(req.params.id);if(!p)return res.status(404).json({message:"Product not found"});res.json({message:"Product deleted"});}catch(e){next(e);}}