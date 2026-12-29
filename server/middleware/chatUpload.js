import multer from "multer";
import { classifyMime, MAX_UPLOAD_BYTES, newFilename } from "../utils/chatMedia.js";
import { uploadBuffer } from "../utils/cloudinary.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (req, file, cb) => classifyMime(file.mimetype) ? cb(null, true) : cb(new Error("Unsupported file type. Use JPG/PNG/WEBP/GIF photos, MP4/WEBM/MOV videos, or audio.")),
});

export const uploadChatMedia = (req, res, next) => {
  upload.single("media")(req, res, async (err) => {
    if (err) {
      const message = err.code === "LIMIT_FILE_SIZE" ? "That file is too large." : err.message || "Upload failed.";
      return res.status(400).json({ message });
    }
    if (!req.file) return next();
    try {
      const rule = classifyMime(req.file.mimetype);
      const resourceType = rule.kind === "image" ? "image" : "video";
      const filename = newFilename(rule.ext);
      const result = await uploadBuffer(req.file.buffer, {
        folder: "taskflow/chat",
        public_id: filename.replace(/\.[^.]+$/, ""),
        resource_type: resourceType,
        type: "authenticated",
        overwrite: false,
        use_filename: false,
      });
      req.file.filename = filename;
      req.file.publicId = result.public_id;
      req.file.resourceType = result.resource_type;
      req.file.deliveryType = "authenticated";
      req.file.format = result.format || rule.ext.slice(1);
      req.file.size = result.bytes || req.file.size;
      req.file.buffer = undefined;
      next();
    } catch (uploadError) {
      console.error("CLOUDINARY CHAT UPLOAD ERROR:", uploadError);
      res.status(502).json({ message: "Could not store the attachment. Please try again." });
    }
  });
};
