import { v2 as cloudinary } from "cloudinary";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const uploadDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../uploads");
const folder = process.env.CLOUDINARY_FOLDER || "pets-palace/products";

export function cloudinaryEnabled() {
  return Boolean(
    process.env.CLOUDINARY_URL ||
      (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET)
  );
}

if (!process.env.CLOUDINARY_URL && cloudinaryEnabled()) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}
cloudinary.config({ secure: true });

function uploadToCloudinary(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder, resource_type: "image" }, (error, result) =>
      error ? reject(error) : resolve(result.secure_url)
    );
    stream.end(buffer);
  });
}

async function saveLocally(file) {
  await fs.mkdir(uploadDir, { recursive: true });
  const name = `${Date.now()}-${crypto.randomInt(1e9)}${path.extname(file.originalname).toLowerCase()}`;
  await fs.writeFile(path.join(uploadDir, name), file.buffer);
  return `/uploads/${name}`;
}

/** Stores a multer memory-storage file and returns its public URL. */
export function storeImage(file) {
  return cloudinaryEnabled() ? uploadToCloudinary(file.buffer) : saveLocally(file);
}

/** Express middleware: stores every uploaded image and sets file.url on each. */
export async function storeUploadedImages(req, res, next) {
  try {
    const files = Object.values(req.files || {}).flat();
    await Promise.all(files.map(async (file) => { file.url = await storeImage(file); }));
    next();
  } catch (error) {
    console.error("Image upload failed:", error.message);
    res.status(502).json({ message: "Image upload failed, please try again" });
  }
}
