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
