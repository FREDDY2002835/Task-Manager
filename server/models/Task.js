import mongoose from "mongoose";

const taskSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Set only for group tasks. Personal tasks leave this null, which
    // is what keeps them out of group views (and vice versa).
    // For group tasks, "user" above is the person who created the task.
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      default: null,
      index: true,
    },

    // The task's steps ("checklist"). When a task has any steps, its
    // progress is COUNTED from them (done steps / all steps) - see
    // utils/taskProgress.js. Without steps, progress is set by hand.
    checklist: [
      {
        text: { type: String, required: true, trim: true, maxlength: 200 },
        done: { type: Boolean, default: false },
        doneAt: { type: Date, default: null },
      },
    ],

    // How far along the task is, 0-100. Kept in step with "status" by
    // utils/taskProgress.js (100% = Done).
    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    // Group tasks only: the member responsible for the task.
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    // e.g. "Development", "UI/UX" - shown as a tag on the task card
    category: {
      type: String,
      trim: true,
      default: "General",
    },

    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Urgent"],
      default: "Medium",
    },

    status: {
      type: String,
      enum: ["Pending", "In Progress", "Done"],
      default: "Pending",
    },

    dueDate: {
      type: Date,
    },

    // Tracks whether the due-date reminder push notification has
    // already been sent for this task, so the reminder job doesn't
    // send it twice. Reset to false whenever dueDate changes.
    reminderSent: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const Task = mongoose.model("Task", taskSchema);

export default Task;
