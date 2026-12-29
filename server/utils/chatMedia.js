import crypto from "crypto";
import fs from "fs";
import path from "path";
import { deleteCloudinaryAsset } from "./cloudinary.js";

// Retained only for reading/removing legacy uploads created before Cloudinary.
export const CHAT_DIR = path.join(process.cwd(), "private", "chat");
const MB = 1024 * 1024;

export const MEDIA_RULES = {
  image: { maxBytes: 10 * MB, types: { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" } },
  video: { maxBytes: 50 * MB, types: { "video/mp4": ".mp4", "video/webm": ".webm", "video/quicktime": ".mov" } },
  audio: { maxBytes: 15 * MB, types: { "audio/webm": ".weba", "audio/ogg": ".ogg", "audio/mp4": ".m4a", "audio/x-m4a": ".m4a", "audio/mpeg": ".mp3", "audio/aac": ".aac", "audio/wav": ".wav" } },
};

export const MAX_UPLOAD_BYTES = Math.max(...Object.values(MEDIA_RULES).map((r) => r.maxBytes));
export const baseMime = (mime = "") => mime.split(";")[0].trim().toLowerCase();

export function classifyMime(mime) {
  const base = baseMime(mime);
  for (const [kind, rule] of Object.entries(MEDIA_RULES)) {
    if (rule.types[base]) return { kind, ext: rule.types[base], maxBytes: rule.maxBytes, mime: base };
  }
  return null;
}

export const newFilename = (ext) => crypto.randomBytes(16).toString("hex") + ext;
export const isValidFilename = (name) => /^[a-f0-9]{32}\.[a-z0-9]{2,5}$/.test(name);
export const filePathFor = (filename) => path.join(CHAT_DIR, filename);

export async function deleteMediaFile(mediaOrFilename) {
  if (!mediaOrFilename) return;
  const media = typeof mediaOrFilename === "string" ? { filename: mediaOrFilename } : mediaOrFilename;
  if (media.publicId) {
    return deleteCloudinaryAsset(media.publicId, media.resourceType || "image", media.deliveryType || "authenticated").catch((err) => {
      console.error("CLOUDINARY MEDIA DELETE ERROR:", err.message);
    });
  }
  if (media.filename && isValidFilename(media.filename)) {
    return fs.promises.unlink(filePathFor(media.filename)).catch(() => {});
  }
}

const signature = (filename, exp) => crypto.createHmac("sha256", process.env.JWT_SECRET || "")
  .update(`chat:${filename}:${exp}`).digest("hex");
const LINK_TTL_SECONDS = 24 * 60 * 60;

export function signedMediaPath(mediaOrFilename) {
  const filename = typeof mediaOrFilename === "string" ? mediaOrFilename : mediaOrFilename?.filename;
  if (!filename) return "";
  const now = Math.floor(Date.now() / 1000);
  const exp = Math.ceil((now + LINK_TTL_SECONDS) / 3600) * 3600;
  return `/api/media/chat/${filename}?exp=${exp}&sig=${signature(filename, exp)}`;
}

export function verifySignature(filename, exp, sig) {
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < Date.now() / 1000 || typeof sig !== "string") return false;
  const expected = Buffer.from(signature(filename, expNum));
  const given = Buffer.from(sig);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}
