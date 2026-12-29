import multer from "multer";
import { MEDIA_RULES, classifyMime, newFilename } from "../utils/chatMedia.js";
import { uploadBuffer } from "../utils/cloudinary.js";
import { deleteMediaFile } from "../utils/chatMedia.js";

export const MAX_IMAGES_PER_UPLOAD = 6;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MEDIA_RULES.image.maxBytes, files: MAX_IMAGES_PER_UPLOAD },
  fileFilter: (req, file, cb) => classifyMime(file.mimetype)?.kind === "image"
    ? cb(null, true)
    : cb(new Error("Only photos can be added (JPG, PNG, WEBP or GIF).")),
});

export const uploadDiaryImages = (req, res, next) => {
  upload.array("images", MAX_IMAGES_PER_UPLOAD)(req, res, async (err) => {
    if (err) {
      const message = err.code === "LIMIT_FILE_SIZE" ? "Each photo can be up to 10 MB."
        : err.code === "LIMIT_UNEXPECTED_FILE" || err.code === "LIMIT_FILE_COUNT" ? `You can add up to ${MAX_IMAGES_PER_UPLOAD} photos at a time.`
        : err.message || "Upload failed.";
      return res.status(400).json({ message });
    }
    try {
      for (const file of req.files || []) {
        const rule = classifyMime(file.mimetype);
        const filename = newFilename(rule.ext);
        const result = await uploadBuffer(file.buffer, {
          folder: "taskflow/diary",
          public_id: filename.replace(/\.[^.]+$/, ""),
          resource_type: "image",
          type: "authenticated",
          overwrite: false,
          use_filename: false,
        });
        Object.assign(file, { filename, publicId: result.public_id, resourceType: result.resource_type, deliveryType: "authenticated", format: result.format || rule.ext.slice(1), size: result.bytes || file.size, buffer: undefined });
      }
      next();
    } catch (uploadError) {
      await Promise.all((req.files || []).filter((file) => file.publicId).map((file) => deleteMediaFile(file)));
      console.error("CLOUDINARY DIARY UPLOAD ERROR:", uploadError);
      res.status(502).json({ message: "Could not store the diary photos. Please try again." });
    }
  });
};
