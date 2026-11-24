import TaskDiary from "../models/TaskDiary.js";
import { deleteMediaFile } from "./chatMedia.js";

// Used when tasks are deleted: removes their diary pages and photo files.
export async function deleteDiaryForTasks(taskIds) {
  if (!taskIds || taskIds.length === 0) return;

  const pages = await TaskDiary.find({ task: { $in: taskIds } }).select("images.filename");

  await Promise.all(
    pages.flatMap((page) => page.images.map((image) => deleteMediaFile(image.filename)))
  );

  await TaskDiary.deleteMany({ task: { $in: taskIds } });
}
