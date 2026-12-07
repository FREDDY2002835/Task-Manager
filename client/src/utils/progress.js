// A task's progress as a whole number 0-100. Tasks saved before progress
// tracking existed fall back to a sensible value from their status.
export function taskProgress(task) {
  if (typeof task?.progress === "number") {
    return Math.max(0, Math.min(100, Math.round(task.progress)));
  }
  return task?.status === "Done" ? 100 : 0;
}

// done steps / all steps, as a whole percentage (same maths as the server)
export const percentFromSteps = (steps) =>
  steps.length === 0
    ? 0
    : Math.round((100 * steps.filter((step) => step.done).length) / steps.length);

// "3/5" for a task with steps, or "" for a task without
export function stepsCaption(task) {
  const steps = task?.checklist ?? [];
  if (steps.length === 0) return "";
  return `${steps.filter((step) => step.done).length}/${steps.length}`;
}
