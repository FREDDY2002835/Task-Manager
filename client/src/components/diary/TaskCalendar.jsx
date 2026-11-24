import { FaChevronLeft, FaChevronRight, FaFlag, FaImage } from "react-icons/fa";
import { monthWeeks, toKey } from "../../utils/calendar";
import { useLanguage } from "../../context/LanguageContext";

// A month as a table of days. Days that have diary notes get a dot (and a
// little photo icon if they have photos); the due date gets a flag.
//   month      -> a Date (any day of the month to show)
//   selected   -> "YYYY-MM-DD" of the highlighted day
//   markers    -> { "YYYY-MM-DD": { count, photos } }
//   dueKey     -> "YYYY-MM-DD" of the task's deadline (optional)
function TaskCalendar({ month, selected, today, markers, dueKey, overdue, onSelect, onPrev, onNext, onToday }) {
  const { t, language } = useLanguage();
  const weeks = monthWeeks(month);

  // Monday ... Sunday, in the app's language (2024-01-01 was a Monday)
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 1 + i).toLocaleDateString(language, { weekday: "short" })
  );

  const title = month.toLocaleDateString(language, { month: "long", year: "numeric" });

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onPrev}
          title={t("diary.prevMonth")}
          className="tap flex items-center justify-center rounded-xl px-4 text-gray-300 hover:bg-white/10 hover:text-white"
        >
          <FaChevronLeft />
        </button>

        <div className="flex flex-col items-center">
          <h3 className="text-base font-semibold capitalize text-white" aria-live="polite">
            {title}
          </h3>
          <button
            type="button"
            onClick={onToday}
            className="tap -my-2 px-4 text-xs hover:underline sm:mb-0 sm:mt-1 sm:px-2"
            style={{ color: "var(--primary-light)" }}
          >
            {t("diary.today")}
          </button>
        </div>

        <button
          type="button"
          onClick={onNext}
          title={t("diary.nextMonth")}
          className="tap flex items-center justify-center rounded-xl px-4 text-gray-300 hover:bg-white/10 hover:text-white"
        >
          <FaChevronRight />
        </button>
      </div>

      <table className="w-full table-fixed border-separate border-spacing-0.5">
        <thead>
          <tr>
            {weekdays.map((name) => (
              <th key={name} className="pb-1 text-xs font-medium capitalize text-gray-400">
                {name}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {weeks.map((week) => (
            <tr key={toKey(week[0])}>
              {week.map((date) => {
                const key = toKey(date);
                const inMonth = date.getMonth() === month.getMonth();
                const isSelected = key === selected;
                const isToday = key === today;
                const marker = markers[key];
                const isDue = key === dueKey;

                return (
                  <td key={key} className="p-0">
                    <button
                      type="button"
                      data-date={key}
                      aria-pressed={isSelected}
                      aria-label={date.toLocaleDateString(language, {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                      onClick={() => onSelect(key)}
                      className={`relative flex h-11 w-full items-center justify-center rounded-xl text-sm transition ${
                        isSelected
                          ? "font-bold text-white"
                          : inMonth
                          ? "text-gray-200 hover:bg-white/10"
                          : "text-gray-600 hover:bg-white/5"
                      }`}
                      style={{
                        background: isSelected ? "var(--primary)" : undefined,
                        boxShadow:
                          isToday && !isSelected ? "inset 0 0 0 2px var(--primary)" : undefined,
                      }}
                    >
                      {date.getDate()}

                      {isDue && (
                        <FaFlag
                          className={`absolute left-1 top-1 text-[9px] ${
                            overdue ? "text-red-400" : "text-orange-400"
                          }`}
                        />
                      )}

                      {marker?.photos && (
                        <FaImage className="absolute right-1 top-1 text-[9px] text-sky-300" />
                      )}

                      {marker && (
                        <span
                          className="absolute bottom-1 h-1.5 w-1.5 rounded-full"
                          style={{ background: isSelected ? "white" : "var(--primary-light)" }}
                        />
                      )}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-400">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--primary-light)" }} />
          {t("diary.legendNotes")}
        </span>
        <span className="flex items-center gap-1.5">
          <FaImage className="text-[10px] text-sky-300" /> {t("diary.legendPhotos")}
        </span>
        {dueKey && (
          <span className="flex items-center gap-1.5">
            <FaFlag className={`text-[10px] ${overdue ? "text-red-400" : "text-orange-400"}`} />
            {t("diary.legendDue")}
          </span>
        )}
      </div>
    </div>
  );
}

export default TaskCalendar;
