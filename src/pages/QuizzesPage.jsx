import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Pencil, Trash2, HelpCircle, Globe, EyeOff } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GradientLoader } from '../components/GradientLoader';

const emptyQuiz = {
  title: '',
  description: '',
  instructions: '',
  categoryId: '',
  durationMinutes: 15,
  passingMarks: 5,
};

export function QuizzesPage() {
  const [quizzes, setQuizzes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyQuiz);
  const [error, setError] = useState('');
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function loadAll() {
    setLoading(true);
    try {
      const [quizData, catData] = await Promise.all([
        adminApi.getQuizzes({ categoryId: categoryFilter || undefined }),
        adminApi.getCategories(),
      ]);
      setQuizzes(quizData);
      setCategories(catData);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [categoryFilter]);

  function openCreate() {
    setEditing(null);
    setForm({
      ...emptyQuiz,
      categoryId: categories[0]?._id || '',
    });
    setError('');
    setModalOpen(true);
  }

  function openEdit(q) {
    setEditing(q);
    setForm({
      title: q.title,
      description: q.description,
      instructions: q.instructions || '',
      categoryId: q.categoryId?._id || q.categoryId || '',
      durationMinutes: q.durationMinutes,
      passingMarks: q.passingMarks,
    });
    setError('');
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await adminApi.updateQuiz(editing._id, form);
      } else {
        await adminApi.createQuiz(form);
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save quiz');
    }
  }

  async function handleTogglePublish(q) {
    try {
      await adminApi.togglePublishQuiz(q._id, !q.isPublished);
      await loadAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update publish status');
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
      await adminApi.deleteQuiz(deleteId);
      setDeleteId(null);
      await loadAll();
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Failed to delete quiz');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Quiz Management</h2>
          <p className="text-sm text-slate-500">Create quizzes, add 4-option MCQs, set duration & passing marks, and publish.</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" /> Create Quiz
        </button>
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <label className="text-sm font-medium text-slate-600">Filter by Category:</label>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <GradientLoader message="Loading quizzes..." />
      ) : quizzes.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No quizzes created yet. Click "Create Quiz" to add one.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {quizzes.map((q) => (
            <div key={q._id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                      {q.categoryId?.name || 'Uncategorized'}
                    </span>
                    <h3 className="mt-2 text-lg font-semibold text-slate-900">{q.title}</h3>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      q.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {q.isPublished ? 'Published' : 'Draft'}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600 line-clamp-2">{q.description}</p>
                <div className="mt-4 grid grid-cols-4 gap-2 rounded-lg bg-slate-50 p-3 text-center text-xs">
                  <div>
                    <p className="text-slate-400">Questions</p>
                    <p className="font-bold text-slate-800">{q.totalQuestions}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Total Marks</p>
                    <p className="font-bold text-slate-800">{q.totalMarks}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Passing</p>
                    <p className="font-bold text-slate-800">{q.passingMarks}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Duration</p>
                    <p className="font-bold text-slate-800">{q.durationMinutes}m</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <Link
                  to={`/quizzes/${q._id}/questions`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  <HelpCircle className="h-3.5 w-3.5" /> Manage Questions ({q.totalQuestions})
                </Link>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleTogglePublish(q)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                      q.isPublished
                        ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                        : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    {q.isPublished ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" /> Unpublish
                      </>
                    ) : (
                      <>
                        <Globe className="h-3.5 w-3.5" /> Publish
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => openEdit(q)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                    title="Edit quiz"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(q._id)}
                    className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                    title="Delete quiz"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Quiz' : 'Create Quiz'}>
        <form onSubmit={handleSave} className="space-y-4">
          {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Quiz Title</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Category</label>
            <select
              required
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Description</label>
            <textarea
              required
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Instructions (Optional)</label>
            <textarea
              rows={2}
              value={form.instructions}
              onChange={(e) => setForm({ ...form, instructions: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Duration (Minutes)</label>
              <input
                type="number"
                min={1}
                max={180}
                required
                value={form.durationMinutes}
                onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Passing Marks</label>
              <input
                type="number"
                min={0}
                required
                value={form.passingMarks}
                onChange={(e) => setForm({ ...form, passingMarks: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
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
              {editing ? 'Update Quiz' : 'Create Quiz'}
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
        title="Delete Quiz"
        message="Delete this quiz along with all of its questions, attempts, and student results? This cannot be undone."
      />
    </div>
  );
}
