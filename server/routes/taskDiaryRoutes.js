import express from "express";
import {
  requireTaskAccess,
  getTaskDetail,
  getDiaryMonth,
  saveDiaryDay,
  deleteDiaryDay,
} from "../controllers/taskDiaryController.js";
import { uploadDiaryImages } from "../middleware/diaryUpload.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Mounted at /api/tasks, so these become /api/tasks/:taskId/...
router.use(protect);

router.get("/:taskId/detail", requireTaskAccess, getTaskDetail);
router.get("/:taskId/diary", requireTaskAccess, getDiaryMonth);

// Order matters: logged in -> may open this task -> only THEN accept photos
router.put("/:taskId/diary/:date", requireTaskAccess, uploadDiaryImages, saveDiaryDay);
router.delete("/:taskId/diary/:date", requireTaskAccess, deleteDiaryDay);

export default router;
