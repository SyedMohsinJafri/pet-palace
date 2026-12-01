import mongoose from "mongoose";
export default mongoose.model("Review", new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  customerName: { type: String, trim: true, maxlength: 80, default: "" },
  product: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
  rating: { type: Number, min: 1, max: 5, required: true },
  comment: { type: String, maxlength: 1200, default: "" },
  isApproved: { type: Boolean, default: false }
}, { timestamps: true }));