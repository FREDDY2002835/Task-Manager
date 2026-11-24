import Task from "../models/Task.js";

// Small, safe, repeatable fixes run when the server starts.
export async function runMigrations() {
  // Tasks finished before progress tracking existed should read 100%, not 0%
  await Task.updateMany(
    { status: "Done", progress: { $exists: false } },
    { $set: { progress: 100 } }
  );
}
