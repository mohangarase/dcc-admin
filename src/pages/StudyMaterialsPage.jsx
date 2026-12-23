import { useEffect, useState } from 'react';
import { Plus, Trash2, FileText, ExternalLink, Pencil } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { resolveMediaUrl } from '../api/client';
import { Modal } from '../components/Modal';

export function StudyMaterialsPage() {
  const [materials, setMaterials] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');

  async function loadAll() {
    setLoading(true);
    try {
      const [matData, catData] = await Promise.all([
        adminApi.getStudyMaterials(),
        adminApi.getCategories(),
      ]);
      setMaterials(matData);
      setCategories(catData);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function openCreate() {
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategoryId(categories[0]?._id || '');
    setFile(null);
    setError('');
    setModalOpen(true);
  }

  function openEdit(mat) {
    setEditing(mat);
    setTitle(mat.title);
    setDescription(mat.description || '');
    setCategoryId(mat.categoryId?._id || mat.categoryId || '');
    setFile(null);
    setError('');
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const formData = new FormData();
    formData.append('title', title);
    formData.append('description', description);
    formData.append('categoryId', categoryId);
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

  async function handleDelete(id) {
    if (!window.confirm('Delete this study material PDF?')) return;
    await adminApi.deleteStudyMaterial(id);
    await loadAll();
  }

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Study Materials (PDF Notes)</h2>
          <p className="text-sm text-slate-500">Upload subject-wise PDF notes for students to view and download.</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" /> Upload PDF
        </button>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500">Loading study materials...</div>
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
                      <span className="text-xs font-medium text-indigo-600">
                        {m.categoryId?.name || 'General'}
                      </span>
                      <h3 className="font-semibold text-slate-900">{m.title}</h3>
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
            <label className="mb-1 block text-sm font-medium text-slate-700">Category</label>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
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
    </div>
  );
}
