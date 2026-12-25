import { useEffect, useState } from 'react';
import { Plus, Trash2, FileText, ExternalLink, Pencil } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { resolveMediaUrl } from '../api/client';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GradientLoader } from '../components/GradientLoader';

export function StudyMaterialsPage() {
  const [materials, setMaterials] = useState([]);
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filterCourseId, setFilterCourseId] = useState('');
  const [filterCategoryId, setFilterCategoryId] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [courseId, setCourseId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [showQuickCat, setShowQuickCat] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [savingQuickCat, setSavingQuickCat] = useState(false);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function loadAll() {
    setLoading(true);
    try {
      const [matData, catData, courseData] = await Promise.all([
        adminApi.getStudyMaterials({
          courseId: filterCourseId || undefined,
          categoryId: filterCategoryId || undefined,
        }),
        adminApi.getCategories(),
        adminApi.getCourses(),
      ]);
      setMaterials(matData || []);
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
    setTitle('');
    setDescription('');
    setCourseId(filterCourseId || '');
    setCategoryId(filterCategoryId || categories[0]?._id || '');
    setShowQuickCat(false);
    setQuickCatName('');
    setFile(null);
    setError('');
    setModalOpen(true);
  }

  function openEdit(mat) {
    setEditing(mat);
    setTitle(mat.title);
    setDescription(mat.description || '');
    setCourseId(mat.courseId?._id || mat.courseId || '');
    setCategoryId(mat.categoryId?._id || mat.categoryId || '');
    setShowQuickCat(false);
    setQuickCatName('');
    setFile(null);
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
      if (newId) setCategoryId(newId);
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
    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('categoryId', categoryId);
    formData.append('courseId', courseId);
    if (file) formData.append('file', file);

    try {
      if (editing) {
        await adminApi.updateStudyMaterial(editing._id, formData);
      } else {
        if (!file) {
          setError('Please select a PDF file to upload');
          return;
        }
        await adminApi.createStudyMaterial(formData);
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to upload study material');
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
      await adminApi.deleteStudyMaterial(deleteId);
      setDeleteId(null);
      await loadAll();
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Failed to delete study material');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Study Materials (PDF Notes)</h2>
          <p className="text-sm text-slate-500">
            Upload course &amp; category-wise PDF notes — visible in Web Portal &amp; Mobile App.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" /> Upload PDF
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
        <GradientLoader message="Loading study materials..." />
      ) : materials.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No PDF study materials uploaded yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {materials.map((m) => (
            <div key={m._id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="rounded-lg bg-rose-50 p-2 text-rose-600">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {m.courseId && (
                          <span className="inline-block rounded-full bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">
                            {m.courseId.shortName || m.courseId.title}
                          </span>
                        )}
                        <span className="text-xs font-medium text-indigo-600">
                          {m.categoryId?.name || 'General'}
                        </span>
                      </div>
                      <h3 className="mt-1 font-semibold text-slate-900">{m.title}</h3>
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-sm text-slate-600">{m.description || 'PDF Study Note'}</p>
                <p className="mt-2 text-xs text-slate-400">
                  {m.fileName} • {((m.fileSizeBytes || 0) / 1024).toFixed(1)} KB
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <a
                  href={resolveMediaUrl(m.fileUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  Open PDF <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <div className="flex gap-2">
                  <button
                    onClick={() => openEdit(m)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(m._id)}
                    className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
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
        title={editing ? 'Edit Study Material' : 'Upload PDF Study Material'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Course (Optional — e.g. MP CPCT, DCA, PGDCA)</label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
              <label className="block text-sm font-medium text-slate-700">Category *</label>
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
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  disabled={savingQuickCat || !quickCatName.trim()}
                  onClick={handleQuickCreateCategory}
                  className="rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                >
                  {savingQuickCat ? 'Adding...' : 'Add'}
                </button>
              </div>
            ) : (
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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
            <label className="mb-1 block text-sm font-medium text-slate-700">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              PDF File {editing ? '(Optional replacement)' : '(Required)'}
            </label>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full text-sm text-slate-600"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              {editing ? 'Update Material' : 'Upload PDF'}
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
        title="Delete Study Material"
        message="Are you sure you want to delete this PDF study material? Students will no longer be able to download it."
      />
    </div>
  );
}
