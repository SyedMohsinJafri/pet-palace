import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import Category from "./models/Category.js";
import StoreSettings from "./models/StoreSettings.js";
import User from "./models/User.js";

const categories = ["Dogs", "Cats", "Toys", "Nutrition", "Grooming", "Accessories", "Bundles"];

try {
  await connectDB();

  for (const name of categories) {
    const slug = name.toLowerCase();
    await Category.updateOne(
      { slug },
      { $setOnInsert: { name, slug, isActive: true } },
      { upsert: true }
    );
  }

  await StoreSettings.updateOne(
    { key: "default" },
    {
      $setOnInsert: {
        key: "default",
        storeName: "Pets Palace",
        shippingFee: Number(process.env.SHIPPING_FEE || 250),
        freeShippingThreshold: Number(process.env.FREE_SHIPPING_THRESHOLD || 5000)
      }
    },
    { upsert: true }
  );

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    const existing = await User.findOne({ email }).select("+password");
    if (existing && existing.role !== "admin") {
      throw new Error("ADMIN_EMAIL belongs to a non-admin account; refusing to change its role.");
    }
    if (!existing) {
      await User.create({
        name: process.env.ADMIN_NAME?.trim() || "Pets Palace Admin",
        email,
        password: await bcrypt.hash(password, 12),
        role: "admin"
      });
      console.log("Created the configured administrator.");
    } else {
      console.log("Configured administrator already exists; left its account unchanged.");
    }
  } else {
    console.log("ADMIN_EMAIL or ADMIN_PASSWORD is unset; administrator creation was skipped.");
  }

  console.log("Seed completed. Existing products and customer data were not modified.");
} finally {
  await mongoose.disconnect();
}
