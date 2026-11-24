import { useEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { FaCamera, FaTimes, FaTrash } from "react-icons/fa";
import Avatar from "../common/Avatar";
import ImageLightbox from "../common/ImageLightbox";
import { fromKey } from "../../utils/calendar";
import { resolveAssetUrl, saveDiaryDay, deleteDiaryDay } from "../../services/api";
import { useLanguage } from "../../context/LanguageContext";

const cardStyle = { borderWidth: 1, borderColor: "var(--primary-dark)" };

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // keep in sync with the server
const MAX_PHOTOS_PER_PAGE = 10;
const MAX_NEW_PER_SAVE = 6;
const MAX_TEXT = 5000;

// Photos in a row of thumbnails. Tap one to see it full-size.
function PhotoGrid({ photos, onOpen, onRemove }) {
  const { t } = useLanguage();

  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
      {photos.map((photo) => (
        <div key={photo.key} className="relative aspect-square overflow-hidden rounded-xl bg-black/30">
          <button type="button" onClick={() => onOpen(photo.src)} className="h-full w-full">
            <img src={photo.src} alt={photo.name || t("diary.photo")} className="h-full w-full object-cover" />
          </button>

          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(photo)}
              title={t("diary.removePhoto")}
              className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-full bg-black/70 text-xs text-white hover:bg-red-600"
            >
              <FaTimes />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

// YOUR page for the day. Remounted (via `key`) whenever the saved page changes,
// so it always starts from what is stored.
function DiaryEditor({ taskId, date, mine, onChanged, onOpenPhoto }) {
  const { t } = useLanguage();

  const [text, setText] = useState(mine?.text ?? "");
  const [removed, setRemoved] = useState([]); // ids of saved photos to remove
  const [added, setAdded] = useState([]); // new photos: { key, file, src }
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  const fileInputRef = useRef(null);
  const addedRef = useRef([]);

  useEffect(() => {
    addedRef.current = added;
  });

  // Free the temporary preview URLs when leaving
  useEffect(
    () => () => addedRef.current.forEach((photo) => URL.revokeObjectURL(photo.src)),
    []
  );

  const savedPhotos = (mine?.images ?? []).filter((image) => !removed.includes(image.id));
  const photoCount = savedPhotos.length + added.length;
  const dirty = text.trim() !== (mine?.text ?? "") || removed.length > 0 || added.length > 0;

  const handlePick = (e) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = ""; // allow picking the same photo again
    if (files.length === 0) return;

    if (files.some((file) => !PHOTO_TYPES.includes(file.type))) return setError(t("diary.errorType"));
    if (files.some((file) => file.size > MAX_PHOTO_BYTES)) return setError(t("diary.errorSize"));
    if (added.length + files.length > MAX_NEW_PER_SAVE) return setError(t("diary.errorBatch"));
    if (photoCount + files.length > MAX_PHOTOS_PER_PAGE) return setError(t("diary.errorCount"));

    setError("");
    setAdded((prev) => [
      ...prev,
      ...files.map((file, i) => ({
        key: `${file.name}-${file.size}-${Date.now()}-${i}`,
        file,
        src: URL.createObjectURL(file),
      })),
    ]);
  };

  const removePhoto = (photo) => {
    if (photo.isNew) {
      URL.revokeObjectURL(photo.src);
      setAdded((prev) => prev.filter((p) => p.key !== photo.key));
    } else {
      setRemoved((prev) => [...prev, photo.key]);
    }
  };

  const handleSave = async () => {
    const formData = new FormData();
    formData.append("text", text.trim());
    if (removed.length > 0) formData.append("removeImages", JSON.stringify(removed));
    added.forEach((photo) => formData.append("images", photo.file, photo.file.name));

    try {
      setSaving(true);
      setProgress(0);
      setError("");

      await saveDiaryDay(
        taskId,
        date,
        formData,
        added.length > 0
          ? (event) => event.total && setProgress(Math.round((event.loaded * 100) / event.total))
          : undefined
      );

      onChanged(date);
    } catch (err) {
      console.error("Failed to save diary page:", err);
      setError(err.response?.data?.message || t("diary.errorSave"));
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(t("diary.confirmDelete"))) return;

    try {
      setSaving(true);
      await deleteDiaryDay(taskId, date);
      onChanged(date);
    } catch (err) {
      console.error("Failed to delete diary page:", err);
      setError(err.response?.data?.message || t("diary.errorSave"));
      setSaving(false);
    }
  };

  const photos = [
    ...savedPhotos.map((image) => ({
      key: image.id,
      src: resolveAssetUrl(image.url),
      name: image.originalName,
      isNew: false,
    })),
    ...added.map((photo) => ({ key: photo.key, src: photo.src, name: photo.file.name, isNew: true })),
  ];

  return (
    <div className="space-y-3">
      <textarea
        value={text}
        maxLength={MAX_TEXT}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("diary.placeholder")}
        rows={6}
        className="w-full resize-y rounded-2xl bg-[#1D2C20] px-4 py-3 text-sm text-white outline-none placeholder:text-gray-500"
        style={cardStyle}
      />

      {text.length > MAX_TEXT - 500 && (
        <p className="text-right text-xs text-gray-400">
          {text.length}/{MAX_TEXT}
        </p>
      )}

      {photos.length > 0 && <PhotoGrid photos={photos} onOpen={onOpenPhoto} onRemove={removePhoto} />}

      {error && (
        <p className="rounded-xl border border-red-900 bg-red-500/10 px-3 py-2 text-xs text-red-400">{error}</p>
      )}

      {saving && added.length > 0 && (
        <div>
          <div className="h-1.5 overflow-hidden rounded-full bg-black/30">
            <div className="h-full rounded-full transition-all" style={{ width: `${progress}%`, background: "var(--primary)" }} />
          </div>
          <p className="mt-1 text-xs text-gray-400">{t("chat.uploading").replace("{p}", progress)}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={PHOTO_TYPES.join(",")}
          onChange={handlePick}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={saving || photoCount >= MAX_PHOTOS_PER_PAGE}
          className="tap flex items-center gap-2 rounded-xl px-4 text-sm text-gray-200 hover:bg-white/10 disabled:opacity-40"
          style={cardStyle}
        >
          <FaCamera /> {t("diary.addPhotos")}
        </button>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !dirty}
          className="tap flex flex-1 items-center justify-center rounded-xl px-5 text-sm font-semibold text-white transition disabled:opacity-40 sm:flex-none"
          style={{ background: "var(--primary)" }}
        >
          {saving ? t("diary.saving") : t("diary.save")}
        </button>

        {mine && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={saving}
            title={t("diary.delete")}
            className="tap flex items-center justify-center rounded-xl px-4 text-red-400 hover:bg-red-500/10 disabled:opacity-40"
          >
            <FaTrash />
          </button>
        )}
      </div>
    </div>
  );
}

// Everything written on one day: your own page (editable) and, for group
// tasks, what the other members wrote (read-only).
//   entries -> the diary pages of this day (from the server)
//   onChanged(date) -> called after a save/delete so the page can reload
function DayDiary({ taskId, date, entries, onChanged }) {
  const { t, language } = useLanguage();
  const [lightbox, setLightbox] = useState(null);

  const mine = entries.find((entry) => entry.mine);
  const others = entries.filter((entry) => !entry.mine);

  const heading = fromKey(date).toLocaleDateString(language, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-4">
      <h3 className="text-base font-semibold capitalize text-white">{heading}</h3>

      <DiaryEditor
        key={`${date}-${mine?._id ?? "new"}-${mine?.updatedAt ?? ""}`}
        taskId={taskId}
        date={date}
        mine={mine}
        onChanged={onChanged}
        onOpenPhoto={setLightbox}
      />

      {others.length > 0 && (
        <div className="space-y-3 border-t pt-4" style={{ borderColor: "var(--primary-dark)" }}>
          <h4 className="text-sm font-semibold text-gray-300">{t("diary.others")}</h4>

          {others.map((entry) => (
            <div key={entry._id} className="space-y-2 rounded-2xl bg-[#1D2C20] p-3" style={cardStyle}>
              <div className="flex items-center gap-2">
                <Avatar src={resolveAssetUrl(entry.author.avatar)} alt={entry.author.name} sizeClass="w-8 h-8" />
                <span className="text-sm font-semibold" style={{ color: "var(--primary-light)" }}>
                  {entry.author.name}
                </span>
              </div>

              {entry.text && <p className="whitespace-pre-wrap break-words text-sm text-gray-200">{entry.text}</p>}

              {entry.images.length > 0 && (
                <PhotoGrid
                  photos={entry.images.map((image) => ({
                    key: image.id,
                    src: resolveAssetUrl(image.url),
                    name: image.originalName,
                  }))}
                  onOpen={setLightbox}
                />
              )}
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {lightbox && <ImageLightbox src={lightbox} onClose={() => setLightbox(null)} />}
      </AnimatePresence>
    </div>
  );
}

export default DayDiary;
