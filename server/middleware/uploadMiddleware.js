import multer from "multer";
import crypto from "crypto";
import { uploadBuffer } from "../utils/cloudinary.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    cb(allowedTypes.includes(file.mimetype) ? null : new Error("Only image files (jpg, png, webp, gif) are allowed."), allowedTypes.includes(file.mimetype));
  },
});

export const uploadAvatar = (req, res, next) => {
  upload.single("avatar")(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ message: err.code === "LIMIT_FILE_SIZE" ? "Avatar must be 5 MB or smaller." : err.message || "Upload failed." });
    }
    if (!req.file) return next();
    try {
      const result = await uploadBuffer(req.file.buffer, {
        folder: "taskflow/avatars",
        public_id: crypto.randomUUID(),
        resource_type: "image",
        type: "upload",
        overwrite: false,
      });
      req.file.cloudinary = result;
      req.file.buffer = undefined;
      next();
    } catch (uploadError) {
      console.error("CLOUDINARY AVATAR UPLOAD ERROR:", uploadError);
      res.status(502).json({ message: "Could not upload your avatar. Please try again." });
    }
  });
};
