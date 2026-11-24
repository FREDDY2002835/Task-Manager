import multer from "multer";
import {
  CHAT_DIR,
  MEDIA_RULES,
  classifyMime,
  newFilename,
} from "../utils/chatMedia.js";

export const MAX_IMAGES_PER_UPLOAD = 6;

// Diary photos are stored like chat files: random names, outside the public
// "uploads" folder, and only reachable through signed, expiring links.
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, CHAT_DIR),
  filename: (req, file, cb) => cb(null, newFilename(classifyMime(file.mimetype).ext)),
});

const upload = multer({
  storage,
  limits: { fileSize: MEDIA_RULES.image.maxBytes, files: MAX_IMAGES_PER_UPLOAD },
  fileFilter: (req, file, cb) => {
    if (classifyMime(file.mimetype)?.kind !== "image") {
      return cb(new Error("Only photos can be added (JPG, PNG, WEBP or GIF)."));
    }
    cb(null, true);
  },
});

// Accepts up to 6 photos in the "images" field; errors become a clean 400.
export const uploadDiaryImages = (req, res, next) => {
  upload.array("images", MAX_IMAGES_PER_UPLOAD)(req, res, (err) => {
    if (!err) return next();

    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Each photo can be up to 10 MB."
        : err.code === "LIMIT_UNEXPECTED_FILE" || err.code === "LIMIT_FILE_COUNT"
        ? `You can add up to ${MAX_IMAGES_PER_UPLOAD} photos at a time.`
        : err.message || "Upload failed.";

    res.status(400).json({ message });
  });
};
