import mongoose from "mongoose";
import ActivityLog from "../models/ActivityLog.js";
import {
  MAX_STEPS,
  MAX_STEP_LENGTH,
  syncFromSteps,
} from "../utils/taskProgress.js";

// A task's steps. These handlers run after requireTaskAccess, so req.task is
// a task the current user may open (their own, or one of their group's).
// Every change recounts the task's progress (and status) from its steps.

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Recount progress, save, and send back what the page needs to refresh
async function saveAndRespond(req, res, status = 200) {
  const task = req.task;
  const previousStatus = task.status;

  syncFromSteps(task);
  await task.save();

  if (task.status !== previousStatus) {
    await ActivityLog.create({
      user: req.user.id,
      task: task._id,
      taskTitle: task.title,
      action: "statusChanged",
      details: `Changed status of "${task.title}" from ${previousStatus} to ${task.status}`,
    });
  }

  res.status(status).json({
    checklist: task.checklist,
    progress: task.progress,
    status: task.status,
  });
}

// =======================
// Add steps. "text" may hold several lines: each line becomes a step, so a
// whole list can be pasted at once.
// =======================
export const addSteps = async (req, res) => {
  try {
    const lines = String(req.body.text ?? "")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      return res.status(400).json({ message: "Write a step first." });
    }

    if (lines.some((line) => line.length > MAX_STEP_LENGTH)) {
      return res
        .status(400)
        .json({ message: `A step can be up to ${MAX_STEP_LENGTH} characters.` });
    }

    if (req.task.checklist.length + lines.length > MAX_STEPS) {
      return res
        .status(400)
        .json({ message: `A task can have up to ${MAX_STEPS} steps.` });
    }

    lines.forEach((text) => req.task.checklist.push({ text }));

    await saveAndRespond(req, res, 201);
  } catch (error) {
    console.error("ADD STEPS ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// =======================
// Tick / untick a step, or rename it: { done?: boolean, text?: string }
// =======================
export const updateStep = async (req, res) => {
  try {
    const step = isValidId(req.params.itemId)
      ? req.task.checklist.id(req.params.itemId)
      : null;

    if (!step) {
      return res.status(404).json({ message: "Step not found." });
    }

    const { done, text } = req.body;

    if (text !== undefined) {
      const clean = String(text).trim();

      if (!clean) {
        return res.status(400).json({ message: "A step can't be empty." });
      }
      if (clean.length > MAX_STEP_LENGTH) {
        return res
          .status(400)
          .json({ message: `A step can be up to ${MAX_STEP_LENGTH} characters.` });
      }

      step.text = clean;
    }

    if (done !== undefined) {
      if (typeof done !== "boolean") {
        return res.status(400).json({ message: "done must be true or false." });
      }

      if (done !== step.done) {
        step.done = done;
        step.doneAt = done ? new Date() : null;
      }
    }

    await saveAndRespond(req, res);
  } catch (error) {
    console.error("UPDATE STEP ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};

// =======================
// Remove a step
// =======================
export const deleteStep = async (req, res) => {
  try {
    const step = isValidId(req.params.itemId)
      ? req.task.checklist.id(req.params.itemId)
      : null;

    if (!step) {
      return res.status(404).json({ message: "Step not found." });
    }

    req.task.checklist.pull(step._id);

    await saveAndRespond(req, res);
  } catch (error) {
    console.error("DELETE STEP ERROR:", error);
    res.status(500).json({ message: error.message });
  }
};
