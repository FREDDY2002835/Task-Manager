import { useRef, useState } from "react";
import { FaCheck, FaPen, FaTimes, FaTrash } from "react-icons/fa";
import { useLanguage } from "../../context/LanguageContext";
import { percentFromSteps } from "../../utils/progress";
import {
  addChecklistSteps,
  updateChecklistStep,
  deleteChecklistStep,
} from "../../services/api";

const cardStyle = { borderWidth: 1, borderColor: "var(--primary-dark)" };

// The task's steps. Tick a step and the task's percentage updates by itself.
//   task      -> the task (uses task.checklist)
//   onChange  -> called with { checklist, progress, status } whenever the
//                steps change, so the page can show the new numbers
function Checklist({ task, onChange }) {
  const { t } = useLanguage();
  const steps = task.checklist ?? [];
  const doneCount = steps.filter((step) => step.done).length;

  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState("");
  const textareaRef = useRef(null);

  const fail = (err) => setError(err.response?.data?.message || t("checklist.errorSave"));

  // ---------------- add ----------------
  const handleAdd = async () => {
    const body = text.trim();
    if (!body || adding) return;

    try {
      setAdding(true);
      setError("");
      const res = await addChecklistSteps(task._id, body);
      onChange(res.data);
      setText("");
      if (textareaRef.current) textareaRef.current.style.height = "auto";
    } catch (err) {
      fail(err);
    } finally {
      setAdding(false);
    }
  };

  const handleKeyDown = (e) => {
    // Enter adds on computers; on phones Enter starts a new line (paste a list!)
    const hasMouse = window.matchMedia?.("(pointer: fine)").matches;
    if (e.key === "Enter" && !e.shiftKey && hasMouse) {
      e.preventDefault();
      handleAdd();
    }
  };

  const handleTextChange = (e) => {
    setText(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
  };

  // ---------------- tick / untick ----------------
  const toggle = async (step) => {
    const next = !step.done;

    // Show the tick and the new percentage at once, then confirm with the server
    const optimistic = steps.map((s) => (s._id === step._id ? { ...s, done: next } : s));
    onChange({ checklist: optimistic, progress: percentFromSteps(optimistic) });

    try {
      setError("");
      const res = await updateChecklistStep(task._id, step._id, { done: next });
      onChange(res.data);
    } catch (err) {
      onChange({ checklist: steps, progress: task.progress }); // put it back
      fail(err);
    }
  };

  // ---------------- rename ----------------
  const startEdit = (step) => {
    setEditingId(step._id);
    setEditText(step.text);
    setError("");
  };

  const saveEdit = async (step) => {
    const clean = editText.trim();
    setEditingId(null);
    if (!clean || clean === step.text) return;

    try {
      const res = await updateChecklistStep(task._id, step._id, { text: clean });
      onChange(res.data);
    } catch (err) {
      fail(err);
    }
  };

  // ---------------- remove ----------------
  const remove = async (step) => {
    try {
      setError("");
      const res = await deleteChecklistStep(task._id, step._id);
      onChange(res.data);
    } catch (err) {
      fail(err);
    }
  };

  return (
    <section className="space-y-4 rounded-2xl bg-[#162117] p-4 sm:p-6" style={cardStyle}>
      <div>
        <h2 className="text-base font-semibold text-white sm:text-lg">{t("checklist.title")}</h2>
        <p className="mt-1 text-sm text-gray-400">
          {steps.length === 0
            ? t("checklist.subtitleEmpty")
            : t("checklist.subtitle")
                .replace("{done}", doneCount)
                .replace("{total}", steps.length)}
        </p>
      </div>

      {steps.length > 0 && (
        <ul className="space-y-1">
          {steps.map((step) => (
            <li key={step._id} className="flex items-center rounded-xl hover:bg-white/5">
              {editingId === step._id ? (
                <>
                  <input
                    autoFocus
                    value={editText}
                    maxLength={200}
                    onChange={(e) => setEditText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") saveEdit(step);
                      if (e.key === "Escape") setEditingId(null);
                    }}
                    className="min-w-0 flex-1 rounded-xl bg-[#1D2C20] px-3 py-2 text-sm text-white outline-none"
                    style={cardStyle}
                  />
                  <button
                    type="button"
                    onClick={() => saveEdit(step)}
                    title={t("checklist.save")}
                    className="tap flex w-11 shrink-0 items-center justify-center text-green-400"
                  >
                    <FaCheck />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    title={t("checklist.cancel")}
                    className="tap flex w-11 shrink-0 items-center justify-center text-gray-400"
                  >
                    <FaTimes />
                  </button>
                </>
              ) : (
                <>
                  {/* the whole left part is one big button: easy to hit with a thumb */}
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={step.done}
                    onClick={() => toggle(step)}
                    className="tap flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 text-left"
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-white transition"
                      style={{
                        borderColor: "var(--primary)",
                        background: step.done ? "var(--primary)" : "transparent",
                      }}
                    >
                      {step.done && <FaCheck className="text-[11px]" />}
                    </span>

                    <span
                      className={`min-w-0 break-words text-sm ${
                        step.done ? "text-gray-500 line-through" : "text-gray-100"
                      }`}
                    >
                      {step.text}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => startEdit(step)}
                    title={t("checklist.edit")}
                    className="tap flex w-10 shrink-0 items-center justify-center text-gray-400 hover:text-white"
                  >
                    <FaPen className="text-xs" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(step)}
                    title={t("checklist.delete")}
                    className="tap flex w-10 shrink-0 items-center justify-center text-gray-400 hover:text-red-400"
                  >
                    <FaTrash className="text-xs" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-2">
        <div className="flex items-end gap-2">
          <textarea
            ref={textareaRef}
            value={text}
            rows={1}
            maxLength={2000}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            placeholder={t("checklist.placeholder")}
            className="max-h-[140px] min-w-0 flex-1 resize-none rounded-2xl bg-[#1D2C20] px-4 py-3 text-sm text-white outline-none placeholder:text-gray-500"
            style={cardStyle}
          />

          <button
            type="button"
            onClick={handleAdd}
            disabled={adding || !text.trim()}
            className="tap rounded-2xl px-5 text-sm font-semibold text-white transition disabled:opacity-40"
            style={{ background: "var(--primary)" }}
          >
            {adding ? t("checklist.adding") : t("checklist.add")}
          </button>
        </div>

        <p className="text-xs text-gray-500">
          {steps.length === 0 ? t("checklist.firstNote") : t("checklist.tip")}
        </p>

        {error && (
          <p className="rounded-xl border border-red-900 bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</p>
        )}
      </div>
    </section>
  );
}

export default Checklist;
