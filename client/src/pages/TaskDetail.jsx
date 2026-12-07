import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FaArrowLeft, FaCalendarAlt, FaCheckCircle, FaFlag, FaMagic, FaUsers } from "react-icons/fa";
import MainLayout from "../layouts/MainLayout";
import PageTransition from "../components/PageTransition";
import ProgressBar from "../components/tasks/ProgressBar";
import Checklist from "../components/tasks/Checklist";
import TaskCalendar from "../components/diary/TaskCalendar";
import DayDiary from "../components/diary/DayDiary";
import Avatar from "../components/common/Avatar";
import { PRIORITY_STYLES } from "../utils/priority";
import { taskProgress, stepsCaption } from "../utils/progress";
import { firstOfMonth, fromKey, monthKeyOf, toKey } from "../utils/calendar";
import { useLanguage } from "../context/LanguageContext";
import {
  getTaskDetail,
  getDiaryMonth,
  updateTask,
  updateGroupTask,
  resolveAssetUrl,
} from "../services/api";

const cardStyle = { borderWidth: 1, borderColor: "var(--primary-dark)" };

const QUICK_STEPS = [0, 25, 50, 75, 100];

// One task, opened: its progress, a calendar, and a diary for every day.
function TaskDetail() {
  const { id } = useParams();
  const { t, language } = useLanguage();

  const [task, setTask] = useState(null);
  const [loadError, setLoadError] = useState("");

  const [draft, setDraft] = useState(null); // slider value while dragging
  const [progressError, setProgressError] = useState("");

  const todayKey = toKey(new Date());
  const [month, setMonth] = useState(() => firstOfMonth(new Date()));
  const [selected, setSelected] = useState(todayKey);
  const [diary, setDiary] = useState({ month: "", entries: [] }); // entries of ONE month
  const [reloadTick, setReloadTick] = useState(0);
  const [savedDate, setSavedDate] = useState("");

  const monthKey = monthKeyOf(month);

  // ---------------- load the task ----------------
  useEffect(() => {
    let cancelled = false;

    getTaskDetail(id)
      .then((res) => {
        if (!cancelled) setTask(res.data);
      })
      .catch((err) => {
        console.error("Failed to open task:", err);
        if (!cancelled) setLoadError(t("taskDetail.notFound"));
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // ---------------- load the diary pages of the month on screen ----------------
  useEffect(() => {
    let cancelled = false;

    getDiaryMonth(id, monthKey)
      .then((res) => {
        // Ignore answers for a month we've already moved away from
        if (!cancelled) setDiary({ month: monthKey, entries: res.data });
      })
      .catch((err) => console.error("Failed to load diary:", err));

    return () => {
      cancelled = true;
    };
  }, [id, monthKey, reloadTick]);

  // ---------------- progress ----------------
  const saveProgress = async (value) => {
    try {
      setProgressError("");
      const res = task.group
        ? await updateGroupTask(task.group._id, task._id, { progress: value })
        : await updateTask(task._id, { progress: value });

      setTask((prev) => ({ ...prev, status: res.data.status, progress: res.data.progress }));
    } catch (err) {
      console.error("Failed to update progress:", err);
      setProgressError(err.response?.data?.message || t("progress.saveError"));
    } finally {
      setDraft(null);
    }
  };

  // ---------------- calendar ----------------
  const goToMonth = (date) => {
    const first = firstOfMonth(date);
    setMonth(first);
    // Select today if it is in this month, otherwise the 1st - so the diary
    // below always shows a day of the month that is on screen
    setSelected(monthKeyOf(first) === monthKeyOf(new Date()) ? todayKey : toKey(first));
  };

  const handleSelect = (key) => {
    setSelected(key);
    const date = fromKey(key);
    if (monthKeyOf(date) !== monthKey) setMonth(firstOfMonth(date));
  };

  const handleChanged = (date) => {
    setReloadTick((n) => n + 1);
    setSavedDate(date);
    setTimeout(() => setSavedDate(""), 2500);
  };

  // ---------------- render ----------------
  const backTo = task?.group ? `/groups/${task.group._id}` : "/tasks";
  const backLabel = task?.group ? t("taskDetail.backToGroup") : t("taskDetail.back");

  const backLink = (
    <Link
      to={backTo}
      className="tap inline-flex items-center gap-2 text-sm text-gray-300 transition hover:text-white"
    >
      <FaArrowLeft /> {backLabel}
    </Link>
  );

  if (loadError) {
    return (
      <PageTransition>
        <MainLayout>
          <div className="mx-auto max-w-3xl space-y-4 py-10 text-center">
            <p className="text-red-400">{loadError}</p>
            <Link to="/tasks" className="tap inline-flex items-center gap-2 text-sm text-gray-300 hover:text-white">
              <FaArrowLeft /> {t("taskDetail.back")}
            </Link>
          </div>
        </MainLayout>
      </PageTransition>
    );
  }

  if (!task) {
    return (
      <PageTransition>
        <MainLayout>
          <p className="py-10 text-center text-gray-400">{t("taskDetail.loading")}</p>
        </MainLayout>
      </PageTransition>
    );
  }

  const progress = taskProgress(task);
  const steps = task.checklist ?? [];
  const hasSteps = steps.length > 0; // with steps, the percentage counts itself
  const shown = draft ?? progress;
  const dueKey = task.dueDate ? toKey(new Date(task.dueDate)) : "";
  const overdue = Boolean(task.dueDate) && task.status !== "Done" && new Date(task.dueDate) < new Date();

  const ready = diary.month === monthKey && monthKeyOf(fromKey(selected)) === monthKey;
  const dayEntries = ready ? diary.entries.filter((entry) => entry.date === selected) : [];

  const markers = {};
  if (diary.month === monthKey) {
    for (const entry of diary.entries) {
      const marker = (markers[entry.date] ??= { count: 0, photos: false });
      marker.count += 1;
      if (entry.images.length > 0) marker.photos = true;
    }
  }

  const dueText = task.dueDate
    ? new Date(task.dueDate).toLocaleDateString(language, { day: "numeric", month: "short", year: "numeric" })
    : t("taskDetail.noDueDate");

  return (
    <PageTransition>
      <MainLayout>
        <div className="mx-auto max-w-4xl space-y-4 sm:space-y-6">
          {/* ================= TASK ================= */}
          <section
            className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#08110A] via-[#102417] to-[#18452A] p-4 sm:p-8 lg:rounded-3xl"
            style={cardStyle}
          >
            <div
              className="absolute -right-10 -top-10 h-48 w-48 rounded-full opacity-20 blur-3xl"
              style={{ background: "var(--primary)" }}
            ></div>

            <div className="relative z-10 space-y-3">
              {backLink}

              <div className="flex flex-wrap items-start justify-between gap-3">
                <h1 className="min-w-0 break-words text-xl font-bold text-white sm:text-3xl">{task.title}</h1>

                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                    PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.Medium
                  }`}
                >
                  {(t(`priority.${task.priority}`) || task.priority).toUpperCase()}
                </span>
              </div>

              {task.description && (
                <p className="whitespace-pre-wrap break-words text-sm text-gray-300 sm:text-base">{task.description}</p>
              )}

              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-300">
                <span className={`flex items-center gap-2 ${overdue ? "font-medium text-red-400" : ""}`}>
                  <FaCalendarAlt /> {dueText}
                  {overdue && ` · ${t("taskDetail.overdue")}`}
                </span>

                <span className="flex items-center gap-2">
                  <FaFlag /> {task.category || "General"}
                </span>

                <span className="flex items-center gap-2" style={{ color: "var(--primary-light)" }}>
                  <FaCheckCircle /> {task.status}
                </span>

                {task.group && (
                  <span className="flex items-center gap-2">
                    <FaUsers /> {task.group.name}
                  </span>
                )}

                {task.group && (
                  <span className="flex items-center gap-2">
                    <Avatar
                      src={resolveAssetUrl(task.assignedTo?.avatar)}
                      alt={task.assignedTo?.name || ""}
                      sizeClass="w-6 h-6"
                    />
                    {task.assignedTo ? task.assignedTo.name : t("groups.unassigned")}
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* ================= PROGRESS ================= */}
          <section className="space-y-4 rounded-2xl bg-[#162117] p-4 sm:p-6" style={cardStyle}>
            <h2 className="text-base font-semibold text-white sm:text-lg">{t("progress.title")}</h2>

            <ProgressBar value={shown} caption={stepsCaption(task)} />

            {hasSteps ? (
              <p className="flex items-center gap-2 rounded-xl bg-black/20 px-3 py-2.5 text-sm text-gray-300">
                <FaMagic className="shrink-0" style={{ color: "var(--primary-light)" }} />
                <span>
                  {t("checklist.auto")}{" "}
                  <span className="text-gray-400">
                    ({t("checklist.autoDetail").replace("{done}", steps.filter((x) => x.done).length).replace("{total}", steps.length)})
                  </span>
                </span>
              </p>
            ) : (
              <>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={shown}
              aria-label={t("progress.set")}
              onChange={(e) => setDraft(Number(e.target.value))}
              onPointerUp={() => draft !== null && saveProgress(draft)}
              onKeyUp={() => draft !== null && saveProgress(draft)}
              onBlur={() => draft !== null && saveProgress(draft)}
              className="w-full"
              style={{ accentColor: "var(--primary)" }}
            />

            <div className="flex flex-wrap gap-2">
              {QUICK_STEPS.map((step) => (
                <button
                  key={step}
                  type="button"
                  onClick={() => saveProgress(step)}
                  className="tap flex flex-1 items-center justify-center rounded-xl px-3 text-sm transition hover:bg-white/10"
                  style={{
                    ...cardStyle,
                    background: progress === step ? "var(--primary)" : undefined,
                    color: progress === step ? "white" : "#d1d5db",
                  }}
                >
                  {step === 100 ? t("progress.complete") : `${step}%`}
                </button>
              ))}
            </div>
              </>
            )}

            {progressError && (
              <p className="rounded-xl border border-red-900 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                {progressError}
              </p>
            )}
          </section>

          {/* ================= STEPS ================= */}
          <Checklist
            task={task}
            onChange={(data) => setTask((prev) => ({ ...prev, ...data }))}
          />

          {/* ================= CALENDAR + DIARY ================= */}
          <section className="space-y-5 rounded-2xl bg-[#162117] p-4 sm:p-6" style={cardStyle}>
            <div>
              <h2 className="text-base font-semibold text-white sm:text-lg">{t("diary.title")}</h2>
              <p className="mt-1 text-sm text-gray-400">{t("diary.subtitle")}</p>
            </div>

            <TaskCalendar
              month={month}
              selected={selected}
              today={todayKey}
              markers={markers}
              dueKey={dueKey}
              overdue={overdue}
              onSelect={handleSelect}
              onPrev={() => goToMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}
              onNext={() => goToMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}
              onToday={() => goToMonth(new Date())}
            />

            <div className="border-t pt-5" style={{ borderColor: "var(--primary-dark)" }}>
              {savedDate && (
                <p className="mb-3 rounded-xl bg-green-500/10 px-3 py-2 text-xs text-green-400" role="status">
                  {t("diary.saved")}
                </p>
              )}

              {ready ? (
                <DayDiary taskId={task._id} date={selected} entries={dayEntries} onChanged={handleChanged} />
              ) : (
                <p className="py-6 text-center text-sm text-gray-400">{t("diary.loading")}</p>
              )}
            </div>
          </section>
        </div>
      </MainLayout>
    </PageTransition>
  );
}

export default TaskDetail;
