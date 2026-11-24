import mongoose from "mongoose";

const imageSchema = new mongoose.Schema(
  {
    filename: String, // random name on disk (never the user's filename)
    originalName: String,
    mimeType: String,
    size: Number, // bytes
  },
  { _id: false }
);

// One diary page: what ONE person wrote (and photographed) about ONE task
// on ONE day. In a group task every member can keep their own page for a day.
const taskDiarySchema = new mongoose.Schema(
  {
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      required: true,
    },

    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // The calendar day as the user sees it, "YYYY-MM-DD"
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },

    text: {
      type: String,
      trim: true,
      default: "",
      maxlength: 5000,
    },

    images: [imageSchema],
  },
  { timestamps: true }
);

// A person has at most one page per task per day
taskDiarySchema.index({ task: 1, author: 1, date: 1 }, { unique: true });
taskDiarySchema.index({ task: 1, date: 1 });

const TaskDiary = mongoose.model("TaskDiary", taskDiarySchema);

export default TaskDiary;
