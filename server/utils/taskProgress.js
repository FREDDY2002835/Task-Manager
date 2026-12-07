// Keeps a task's STATUS and PROGRESS (0-100%) telling the same story.
//
//   Setting progress to 100%            -> status becomes Done
//   Setting progress above 0 on a To Do -> status becomes In Progress
//   Lowering progress on a Done task    -> it is reopened (In Progress)
//   Marking a task Done                 -> progress becomes 100%
//   Moving a Done task back             -> progress drops to 90% (In Progress) or 0% (To Do)
//
// If the user sends nothing about progress and doesn't change the status,
// the stored progress is left exactly as it is.

export const isValidProgress = (value) =>
  value !== null &&
  value !== "" &&
  Number.isFinite(Number(value)) &&
  Number(value) >= 0 &&
  Number(value) <= 100;

// current: { status, progress } as stored now ({} for a new task)
// changes: { status?, progress? } as sent by the user
export function resolveProgress(current, changes) {
  const { status, progress } = changes;

  let nextStatus = status ?? current.status ?? "Pending";
  let nextProgress = current.progress ?? 0;

  if (progress !== undefined) {
    nextProgress = Math.round(Number(progress));

    if (nextProgress >= 100) nextStatus = "Done";
    else if (nextProgress > 0 && nextStatus === "Pending") nextStatus = "In Progress";
    else if (nextProgress < 100 && nextStatus === "Done") nextStatus = "In Progress";
  } else if (status !== undefined && status !== current.status) {
    if (status === "Done") {
      nextProgress = 100;
    } else if (current.status === "Done" && nextProgress === 100) {
      nextProgress = status === "In Progress" ? 90 : 0;
    }
  }

  return { status: nextStatus, progress: nextProgress };
}

// ---------------------------------------------------------------
// Steps ("checklist"): progress counts itself
// ---------------------------------------------------------------

export const MAX_STEPS = 50;
export const MAX_STEP_LENGTH = 200;

// done steps / all steps, as a whole percentage
export const percentFromSteps = (steps) =>
  steps.length === 0
    ? 0
    : Math.round((100 * steps.filter((step) => step.done).length) / steps.length);

// Sets done/doneAt on a task's steps from a list of true/false flags.
export function applyStepFlags(task, flags) {
  task.checklist.forEach((step, index) => {
    const done = flags[index];
    if (done !== step.done) {
      step.done = done;
      step.doneAt = done ? new Date() : null;
    }
  });
}

// After the steps change (added, ticked, edited, removed), update progress
// and status from them. A task with no steps keeps its hand-set progress.
export function syncFromSteps(task) {
  if (task.checklist.length === 0) return;

  const next = resolveProgress(
    { status: task.status, progress: task.progress },
    { progress: percentFromSteps(task.checklist) }
  );

  task.status = next.status;
  task.progress = next.progress;
}

// Works out status + progress when someone edits a task's status/progress.
// For a task WITH steps, progress always comes from the steps:
//   -> Done        ticks every step
//   Done -> To Do  un-ticks every step (start over)
//   Done -> In Progress   un-ticks the step finished last (reopened)
//   anything else  leaves the steps alone
// Returns { status, progress, flags } - apply `flags` with applyStepFlags
// (flags is null for tasks without steps).
export function resolveTaskState(task, changes) {
  const steps = task.checklist ?? [];

  if (steps.length === 0) {
    return {
      ...resolveProgress({ status: task.status, progress: task.progress }, changes),
      flags: null,
    };
  }

  const { status } = changes;
  const nextStatus = status ?? task.status;
  let flags = steps.map((step) => step.done);

  if (status !== undefined && status !== task.status) {
    if (status === "Done") {
      flags = flags.map(() => true);
    } else if (task.status === "Done") {
      if (status === "Pending") {
        flags = flags.map(() => false);
      } else {
        let latest = -1;
        let latestTime = -Infinity;
        steps.forEach((step, index) => {
          const time = step.doneAt ? new Date(step.doneAt).getTime() : 0;
          if (step.done && time >= latestTime) {
            latest = index;
            latestTime = time;
          }
        });
        if (latest >= 0) flags[latest] = false;
      }
    }
  }

  const done = flags.filter(Boolean).length;

  return {
    status: nextStatus,
    progress: Math.round((100 * done) / steps.length),
    flags,
  };
}
