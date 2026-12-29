import "dotenv/config";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import User from "../models/User.js";
import Message from "../models/Message.js";
import TaskDiary from "../models/TaskDiary.js";

const root = process.cwd();
const chatDir = path.join(root, "private", "chat");
const avatarDir = path.join(root, "uploads", "avatars");
const cache = new Map();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

function requireEnv(name) {
  if (!process.env[name]) throw new Error(`Missing ${name} in your local .env file.`);
}

async function uploadLocal(filename, folder, resourceType, deliveryType) {
  const key = `${folder}:${filename}`;
  if (cache.has(key)) return cache.get(key);
  const localPath = path.join(folder === "taskflow/avatars" ? avatarDir : chatDir, path.basename(filename));
  if (!fs.existsSync(localPath)) {
    console.warn(`MISSING LOCAL FILE (left unchanged): ${localPath}`);
    return null;
  }
  const result = await cloudinary.uploader.upload(localPath, {
    folder,
    resource_type: resourceType,
    type: deliveryType,
    use_filename: false,
    unique_filename: true,
    overwrite: false,
  });
  cache.set(key, result);
  return result;
}

async function main() {
  for (const name of ["MONGO_URI", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]) requireEnv(name);
  await mongoose.connect(process.env.MONGO_URI, { tls: true });

  let migrated = 0;
  const messages = await Message.find({ "media.filename": { $exists: true }, "media.publicId": { $exists: false } });
  for (const message of messages) {
    const media = message.media;
    const resourceType = String(media.mimeType || "").startsWith("image/") ? "image" : "video";
    const result = await uploadLocal(media.filename, "taskflow/chat", resourceType, "authenticated");
    if (!result) continue;
    media.publicId = result.public_id;
    media.resourceType = result.resource_type;
    media.deliveryType = "authenticated";
    media.format = result.format || path.extname(media.filename).slice(1);
    await message.save();
    migrated += 1;
  }

  const pages = await TaskDiary.find({ "images.filename": { $exists: true } });
  for (const page of pages) {
    let changed = false;
    for (const media of page.images) {
      if (media.publicId) continue;
      const result = await uploadLocal(media.filename, "taskflow/diary", "image", "authenticated");
      if (!result) continue;
      media.publicId = result.public_id;
      media.resourceType = result.resource_type;
      media.deliveryType = "authenticated";
      media.format = result.format || path.extname(media.filename).slice(1);
      changed = true;
      migrated += 1;
    }
    if (changed) await page.save();
  }

  const users = await User.find({ avatar: { $regex: "^/uploads/avatars/" } });
  for (const user of users) {
    if (user.avatarPublicId) continue;
    const filename = path.basename(user.avatar);
    const result = await uploadLocal(filename, "taskflow/avatars", "image", "upload");
    if (!result) continue;
    user.avatar = result.secure_url;
    user.avatarPublicId = result.public_id;
    await user.save();
    migrated += 1;
  }

  console.log(`Migration complete. Uploaded/updated ${migrated} media records.`);
  console.log("Original local files were not deleted. Verify the app and Cloudinary assets before removing them.");
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error("MEDIA MIGRATION FAILED:", error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
