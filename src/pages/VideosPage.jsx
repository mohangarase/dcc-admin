import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, PlaySquare, ExternalLink, Clock } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GradientLoader } from '../components/GradientLoader';

function extractYoutubeIdClient(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  const idPattern = /^[A-Za-z0-9_-]{11}$/;
  if (idPattern.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    if (host === 'youtu.be') {
      const candidate = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return idPattern.test(candidate) ? candidate : '';
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = parsed.searchParams.get('v');
      if (v && idPattern.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
        return idPattern.test(parts[1]) ? parts[1] : '';
      }
    }
  } catch {
    return '';
  }
  return '';
}

const emptyForm = {
  title: '',
  courseId: '',
  categoryId: '',
  youtubeUrl: '',
  durationLabel: '',
  description: '',
  isActive: true,
};

export function VideosPage() {
  const [videos, setVideos] = useState([]);
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filterCourseId, setFilterCourseId] = useState('');
  const [filterCategoryId, setFilterCategoryId] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [showQuickCat, setShowQuickCat] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [savingQuickCat, setSavingQuickCat] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function loadAll() {
    setLoading(true);
    try {
      const [videoData, catData, courseData] = await Promise.all([
        adminApi.getVideos({
          courseId: filterCourseId || undefined,
          categoryId: filterCategoryId || undefined,
        }),
        adminApi.getCategories(),
        adminApi.getCourses(),
      ]);
      setVideos(videoData || []);
      setCategories(catData || []);
      setCourses(courseData || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [filterCourseId, filterCategoryId]);

  function openCreate() {
    setEditing(null);
    setForm({
      ...emptyForm,
      courseId: filterCourseId || '',
      categoryId: filterCategoryId || categories[0]?._id || '',
    });
    setShowQuickCat(false);
    setQuickCatName('');
    setError('');
    setModalOpen(true);
  }

  function openEdit(v) {
    setEditing(v);
    setForm({
      title: v.title || '',
      courseId: v.courseId?._id || v.courseId || '',
      categoryId: v.categoryId?._id || v.categoryId || '',
      youtubeUrl: v.youtubeUrl || '',
      durationLabel: v.durationLabel || '',
      description: v.description || '',
      isActive: v.isActive !== false,
    });
    setShowQuickCat(false);
    setQuickCatName('');
    setError('');
    setModalOpen(true);
  }

  async function handleQuickCreateCategory() {
    const trimmed = quickCatName.trim();
    if (!trimmed) return;
    setSavingQuickCat(true);
    setError('');
    try {
      const created = await adminApi.createCategory({
        name: trimmed,
        order: categories.length + 1,
        isActive: true,
      });
      const updatedCats = await adminApi.getCategories();
      setCategories(updatedCats || []);
      const newId = created?.data?._id || created?._id || '';
      if (newId) {
        setForm((prev) => ({ ...prev, categoryId: newId }));
      }
      setQuickCatName('');
      setShowQuickCat(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add category');
    } finally {
      setSavingQuickCat(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await adminApi.updateVideo(editing._id, form);
      } else {
        await adminApi.createVideo(form);
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save video lecture');
    }
  }

  function handleDelete(id) {
    setDeleteError('');
    setDeleteId(id);
  }

  async function executeDelete() {
    if (!deleteId) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminApi.deleteVideo(deleteId);
      setDeleteId(null);
      await loadAll();
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Failed to delete video');
    } finally {
      setDeleting(false);
    }
  }

  const previewYoutubeId = extractYoutubeIdClient(form.youtubeUrl);

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <PlaySquare className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Video Classes (YouTube)</h2>
            <p className="text-sm text-slate-500">
              Add course &amp; category-wise YouTube video URLs — visible in Web Portal &amp; Mobile App.
            </p>
          </div>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" /> Add Video URL
        </button>
      </div>

      {/* Course & Category Filter Pills */}
      <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-bold uppercase tracking-wider text-slate-400">
            Course:
          </span>
          <button
            onClick={() => setFilterCourseId('')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filterCourseId === ''
                ? 'bg-slate-900 text-white shadow-sm'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            All Courses
          </button>
          {courses.map((c) => (
            <button
              key={c._id}
              onClick={() => setFilterCourseId(c._id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filterCourseId === c._id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {c.shortName || c.title}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-bold uppercase tracking-wider text-slate-400">
            Category:
          </span>
          <button
            onClick={() => setFilterCategoryId('')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filterCategoryId === ''
                ? 'bg-brand-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c._id}
              onClick={() => setFilterCategoryId(c._id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filterCategoryId === c._id
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <GradientLoader message="Loading video classes..." />
      ) : videos.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No video lectures added in this category yet. Click <strong>Add Video URL</strong> to add one.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {videos.map((v) => (
            <div
              key={v._id}
              className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <div>
                <div className="relative aspect-video bg-slate-900">
                  <img
                    src={v.thumbnailUrl || `https://img.youtube.com/vi/${v.youtubeId}/hqdefault.jpg`}
                    alt={v.title}
                    className="h-full w-full object-cover"
                  />
                  {v.durationLabel && (
                    <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-slate-950/85 px-2 py-0.5 text-xs font-semibold text-white">
                      <Clock className="h-3 w-3" /> {v.durationLabel}
                    </span>
                  )}
                  <span
                    className={`absolute left-2 top-2 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      v.isActive ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-200'
                    }`}
                  >
                    {v.isActive ? 'Published' : 'Hidden'}
                  </span>
                </div>

                <div className="p-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {v.courseId && (
                      <span className="inline-block rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-white">
                        {v.courseId.shortName || v.courseId.title}
                      </span>
                    )}
                    <span className="inline-block rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-brand-600">
                      {v.categoryId?.name || 'Uncategorized'}
                    </span>
                  </div>
                  <h3 className="mt-2 font-bold text-slate-900 line-clamp-2">{v.title}</h3>
                  {v.description && (
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2">{v.description}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
                <a
                  href={v.youtubeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open YouTube
                </a>
                <div className="flex gap-1">
                  <button
                    onClick={() => openEdit(v)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                    title="Edit video"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(v._id)}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                    title="Delete video"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit YouTube Video Lecture' : 'Add YouTube Video Lecture'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Course (Optional — e.g. MP CPCT, DCA, PGDCA)</label>
            <select
              value={form.courseId}
              onChange={(e) => setForm({ ...form, courseId: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-600"
            >
              <option value="">All Courses / General</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.shortName ? `${c.shortName} — ${c.title}` : c.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700">Subject Category *</label>
              <button
                type="button"
                onClick={() => setShowQuickCat((v) => !v)}
                className="text-xs font-semibold text-brand-600 hover:underline"
              >
                {showQuickCat ? 'Cancel New Category' : '+ New Category'}
              </button>
            </div>
            {showQuickCat ? (
              <div className="flex gap-2">
                <input
                  value={quickCatName}
                  onChange={(e) => setQuickCatName(e.target.value)}
                  placeholder="Enter new category name..."
                  className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-brand-600"
                />
                <button
                  type="button"
                  disabled={savingQuickCat || !quickCatName.trim()}
                  onClick={handleQuickCreateCategory}
                  className="rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  {savingQuickCat ? 'Adding...' : 'Add'}
                </button>
              </div>
            ) : (
              <select
                required
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-600"
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Video Title *</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. MS Word Complete Tutorial - Class 1"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-600"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">YouTube Video URL *</label>
            <input
              required
              value={form.youtubeUrl}
              onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })}
              placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-600"
            />
            {previewYoutubeId && (
              <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
                <img
                  src={`https://img.youtube.com/vi/${previewYoutubeId}/hqdefault.jpg`}
                  alt="YouTube thumbnail preview"
                  className="h-36 w-full object-cover"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Duration (Optional)</label>
              <input
                value={form.durationLabel}
                onChange={(e) => setForm({ ...form, durationLabel: e.target.value })}
                placeholder="e.g. 18:45"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-600"
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600"
                />
                Visible to Students
              </label>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Description (Optional)</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Topics covered in this video..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand-600"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700"
            >
              {editing ? 'Update Video' : 'Add Video'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={executeDelete}
        loading={deleting}
        error={deleteError}
        title="Delete Video Lecture"
        message="Are you sure you want to delete this YouTube video lecture?"
      />
    </div>
  );
}
