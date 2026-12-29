import mongoose from "mongoose";
import Task from "../models/Task.js";
import Group from "../models/Group.js";
import TaskDiary from "../models/TaskDiary.js";
import { deleteMediaFile, signedMediaPath } from "../utils/chatMedia.js";

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const MAX_TEXT = 5000;
const MAX_IMAGES_PER_PAGE = 10;

// "2026-11-18" must be a real calendar day (not "2026-02-31")
function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const isMonth = (value) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value || "");

const discard = (files = []) =>
  Promise.all(files.map((file) => deleteMediaFile(file)));

// ---------------------------------------------------------------
// Route middleware: you can open a task (and its diary) if it is YOUR
// personal task, or it belongs to a group you are a member of.
// Anyone else gets a 404, so task ids can't be probed.
// ---------------------------------------------------------------
export const requireTaskAccess = async (req, res, next) => {
  try {
    const { taskId } = req.params;

    if (!isValidId(taskId)) {
      return res.status(404).json({ message: "Task not found." });
    }

    const task = await Task.findById(taskId);
    let group = null;
    let allowed = false;

    if (task?.group) {
      group = await Group.findOne({
        _id: task.group,
        "members.user": req.user.id,
      }).select("name");
      allowed = Boolean(group);
    } else if (task) {
      allowed = task.user.toString() === req.user.id;
    }

    if (!task || !allowed) {
      return res.status(404).json({ message: "Task not found." });
    }

    req.task = task;
    req.taskGroup = group;
    next();
  } catch (error) {
    console.error("TASK ACCESS CHECK ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// =======================
// One task, for the detail page (personal or group)
// =======================
export const getTaskDetail = async (req, res) => {
  try {
    const task = await req.task.populate([
      { path: "assignedTo", select: "name email avatar title" },
      { path: "user", select: "name avatar" },
    ]);

    res.status(200).json({
      ...task.toObject(),
      group: req.taskGroup ? { _id: req.taskGroup._id, name: req.taskGroup.name } : null,
    });
  } catch (error) {
    console.error("GET TASK DETAIL ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

function serializeEntry(entry, userId) {
  const author = entry.author?._id
    ? { _id: entry.author._id, name: entry.author.name, avatar: entry.author.avatar }
    : { _id: null, name: "Deleted user", avatar: "" };

  return {
    _id: entry._id,
    date: entry.date,
    text: entry.text,
    author,
    mine: String(author._id) === userId,
    images: entry.images.map((image) => ({
      id: image.filename, // used to remove the photo later
      url: signedMediaPath(image),
      originalName: image.originalName,
    })),
    updatedAt: entry.updatedAt,
  };
}

// =======================
// A month of diary pages: ?month=YYYY-MM
// Personal task: just yours. Group task: every member's pages.
// =======================
export const getDiaryMonth = async (req, res) => {
  try {
    const { month } = req.query;

    if (!isMonth(month)) {
      return res.status(400).json({ message: "month must look like 2026-11." });
    }

    const entries = await TaskDiary.find({
      task: req.task._id,
      date: { $gte: `${month}-01`, $lte: `${month}-31` },
    })
      .sort({ date: 1, createdAt: 1 })
      .populate("author", "name avatar");

    res.status(200).json(entries.map((entry) => serializeEntry(entry, req.user.id)));
  } catch (error) {
    console.error("GET DIARY ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// =======================
// Write YOUR diary page for one day (create or update)
// multipart/form-data:
//   text          - the page's text (omit to keep the current text)
//   images        - up to 6 new photos
//   removeImages  - JSON list of photo ids to remove, e.g. ["ab12.jpg"]
// A page with no text and no photos is removed.
// =======================
export const saveDiaryDay = async (req, res) => {
  const uploaded = req.files || [];

  try {
    const { date } = req.params;

    if (!isRealDate(date)) {
      await discard(uploaded);
      return res.status(400).json({ message: "That isn't a valid date." });
    }

    let remove = [];
    if (req.body.removeImages) {
      try {
        const parsed = JSON.parse(req.body.removeImages);
        remove = Array.isArray(parsed) ? parsed.map(String) : [];
      } catch {
        await discard(uploaded);
        return res.status(400).json({ message: "removeImages must be a JSON list." });
      }
    }

    if (req.body.text !== undefined && String(req.body.text).length > MAX_TEXT) {
      await discard(uploaded);
      return res
        .status(400)
        .json({ message: `A diary page can hold up to ${MAX_TEXT} characters.` });
    }

    let entry = await TaskDiary.findOne({
      task: req.task._id,
      author: req.user.id,
      date,
    });

    const existing = entry?.images ?? [];
    // Only photos that really belong to THIS page can be removed
    const toRemove = existing.filter((image) => remove.includes(image.filename));
    const kept = existing.filter((image) => !remove.includes(image.filename));

    if (kept.length + uploaded.length > MAX_IMAGES_PER_PAGE) {
      await discard(uploaded);
      return res.status(400).json({
        message: `A diary page can hold up to ${MAX_IMAGES_PER_PAGE} photos.`,
      });
    }

    // Browsers send Enter as "\r\n" in forms; store plain "\n" line breaks
    const text =
      req.body.text !== undefined
        ? String(req.body.text).replace(/\r\n/g, "\n").trim()
        : entry?.text ?? "";

    const added = uploaded.map((file) => ({
      filename: file.filename,
      publicId: file.publicId,
      resourceType: file.resourceType,
      deliveryType: file.deliveryType,
      format: file.format,
      originalName: (file.originalname || "").slice(0, 120),
      mimeType: file.mimetype.split(";")[0],
      size: file.size,
    }));

    const images = [...kept, ...added];

    // Nothing left on the page -> remove it
    if (!text && images.length === 0) {
      if (entry) await entry.deleteOne();
      await Promise.all(toRemove.map((image) => deleteMediaFile(image)));
      return res.status(200).json({ deleted: true, date });
    }

    if (!entry) {
      entry = new TaskDiary({ task: req.task._id, author: req.user.id, date });
    }

    entry.text = text;
    entry.images = images;
    await entry.save();

    await Promise.all(toRemove.map((image) => deleteMediaFile(image)));
    await entry.populate("author", "name avatar");

    res.status(200).json(serializeEntry(entry, req.user.id));
  } catch (error) {
    await discard(uploaded);
    console.error("SAVE DIARY ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// =======================
// Delete YOUR diary page for one day
// =======================
export const deleteDiaryDay = async (req, res) => {
  try {
    const { date } = req.params;

    if (!isRealDate(date)) {
      return res.status(400).json({ message: "That isn't a valid date." });
    }

    const entry = await TaskDiary.findOne({
      task: req.task._id,
      author: req.user.id,
      date,
    });

    if (!entry) {
      return res.status(404).json({ message: "Nothing written on that day." });
    }

    await entry.deleteOne();
    await Promise.all(entry.images.map((image) => deleteMediaFile(image)));

    res.status(200).json({ message: "Diary page deleted." });
  } catch (error) {
    console.error("DELETE DIARY ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};
