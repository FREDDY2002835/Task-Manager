// A task's progress as a whole number 0-100. Tasks saved before progress
// tracking existed fall back to a sensible value from their status.
export function taskProgress(task) {
  if (typeof task?.progress === "number") {
    return Math.max(0, Math.min(100, Math.round(task.progress)));
  }
  return task?.status === "Done" ? 100 : 0;
}
