import { useEffect, useState } from 'react';
import { Keyboard, Plus, Pencil, Trash2, Download, Search } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GradientLoader } from '../components/GradientLoader';

const emptyParagraph = {
  title: '',
  language: 'english',
  category: 'General',
  difficulty: 'medium',
  content: '',
  isActive: true,
};

export function TypingPage() {
  const [tab, setTab] = useState('reports');
  const [paragraphs, setParagraphs] = useState([]);
  const [results, setResults] = useState([]);
  const [search, setSearch] = useState('');
  const [paragraphId, setParagraphId] = useState('');
  const [language, setLanguage] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyParagraph);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null); // { type: 'paragraph' | 'result', id, label }
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function loadAll() {
    setLoading(true);
    try {
      const [paraData, resultData] = await Promise.all([
        adminApi.getTypingParagraphs(),
        adminApi.getTypingResults({
          search: search || undefined,
          paragraphId: paragraphId || undefined,
          language: language || undefined,
          durationMinutes: durationMinutes || undefined,
        }),
      ]);
      setParagraphs(paraData);
      setResults(resultData);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [paragraphId, language, durationMinutes]);

  function openCreate() {
    setEditing(null);
    setForm({
      ...emptyParagraph,
      language: language || 'english',
    });
    setError('');
    setModalOpen(true);
  }

  function openEdit(p) {
    setEditing(p);
    setForm({
      title: p.title,
      language: p.language || 'english',
      category: p.category || 'General',
      difficulty: p.difficulty || 'medium',
      content: p.content,
      isActive: Boolean(p.isActive),
    });
    setError('');
    setModalOpen(true);
  }

  async function handleSaveParagraph(e) {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await adminApi.updateTypingParagraph(editing._id, form);
      } else {
        await adminApi.createTypingParagraph(form);
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save paragraph');
    }
  }

  function handleDeleteParagraph(p) {
    setDeleteError('');
    setConfirmDelete({ type: 'paragraph', id: p._id, label: p.title });
  }

  function handleDeleteTypingResult(r) {
    setDeleteError('');
    setConfirmDelete({
      type: 'result',
      id: r._id,
      label: `${r.studentId?.fullName || 'Student'} - ${r.paragraphId?.title || 'Typing Test'}`,
    });
  }

  async function executeDelete() {
    if (!confirmDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      if (confirmDelete.type === 'paragraph') {
        await adminApi.deleteTypingParagraph(confirmDelete.id);
      } else {
        await adminApi.deleteTypingResult(confirmDelete.id);
      }
      setConfirmDelete(null);
      await loadAll();
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  }

  const filteredParagraphs = paragraphs.filter((p) =>
    language ? (p.language || 'english') === language : true
  );

  const englishParagraphCount = paragraphs.filter((p) => (p.language || 'english') === 'english').length;
  const hindiParagraphCount = paragraphs.filter((p) => p.language === 'hindi').length;

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-50 p-2.5 text-brand-600">
            <Keyboard className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Typing Practice & Reports</h2>
            <p className="text-sm text-slate-500">
              Monitor student WPM, accuracy & mistakes, and manage practice paragraphs.
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setTab('reports')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'reports'
                ? 'bg-brand-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            Student Reports ({results.length})
          </button>
          <button
            onClick={() => setTab('paragraphs')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'paragraphs'
                ? 'bg-brand-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            Paragraphs ({filteredParagraphs.length})
          </button>
        </div>
      </div>

      {/* Language Separation Bar: All | English | Hindi */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Language:
          </span>
          {[
            { id: '', label: `All (${paragraphs.length})` },
            { id: 'english', label: `English (${englishParagraphCount})` },
            { id: 'hindi', label: `Hindi / हिंदी (${hindiParagraphCount})` },
          ].map((item) => (
            <button
              key={item.id || 'all'}
              onClick={() => {
                setLanguage(item.id);
                setParagraphId('');
              }}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                language === item.id
                  ? 'bg-brand-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'paragraphs' && (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" /> Add {language === 'hindi' ? 'Hindi' : language === 'english' ? 'English' : ''} Paragraph
          </button>
        )}
      </div>

      {tab === 'reports' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-1 flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadAll()}
                  placeholder="Search student name, mobile, or paragraph..."
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
                />
              </div>
              <select
                value={paragraphId}
                onChange={(e) => setParagraphId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">All Paragraphs</option>
                {filteredParagraphs.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">All Durations</option>
                <option value="5">5 Minutes</option>
                <option value="10">10 Minutes</option>
                <option value="15">15 Minutes</option>
              </select>
              <button
                onClick={loadAll}
                className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
              >
                Apply
              </button>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() =>
                  adminApi.exportTypingResults({
                    format: 'csv',
                    search,
                    paragraphId,
                    language,
                    durationMinutes,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </button>
              <button
                onClick={() =>
                  adminApi.exportTypingResults({
                    format: 'xlsx',
                    search,
                    paragraphId,
                    language,
                    durationMinutes,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <Download className="h-3.5 w-3.5" /> Excel
              </button>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {loading ? (
              <GradientLoader message="Loading typing reports..." />
            ) : results.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No student typing tests recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Student</th>
                      <th className="px-5 py-3">Paragraph</th>
                      <th className="px-5 py-3">Language</th>
                      <th className="px-5 py-3">Mode</th>
                      <th className="px-5 py-3">Net WPM</th>
                      <th className="px-5 py-3">Gross</th>
                      <th className="px-5 py-3">Accuracy</th>
                      <th className="px-5 py-3">Mistakes</th>
                      <th className="px-5 py-3">Backspaces</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {results.map((r) => (
                      <tr key={r._id} className="hover:bg-slate-50">
                        <td className="px-5 py-3.5 font-medium text-slate-900">
                          {r.studentId?.fullName || 'Student'}
                          <div className="text-xs text-slate-400">{r.studentId?.mobile}</div>
                        </td>
                        <td className="px-5 py-3.5 text-slate-700">{r.paragraphId?.title}</td>
                        <td className="px-5 py-3.5 uppercase text-xs font-semibold text-brand-600">
                          {r.paragraphId?.language || 'english'}
                        </td>
                        <td className="px-5 py-3.5">{r.durationMinutes} min</td>
                        <td className="px-5 py-3.5 font-bold text-brand-600">{r.netWpm} WPM</td>
                        <td className="px-5 py-3.5">{r.grossWpm} WPM</td>
                        <td className="px-5 py-3.5 font-semibold text-emerald-600">{r.accuracy}%</td>
                        <td className="px-5 py-3.5 text-rose-600">{r.totalMistakes}</td>
                        <td className="px-5 py-3.5">{r.backspaceCount}</td>
                        <td className="px-5 py-3.5 text-slate-500">
                          {new Date(r.submittedAt).toLocaleString('en-IN')}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            onClick={() => handleDeleteTypingResult(r)}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                            title="Delete typing report"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredParagraphs.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              No paragraphs found in this language. Click Add Paragraph above to create one.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredParagraphs.map((p) => (
              <div key={p._id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold uppercase text-emerald-700">
                        {p.language || 'english'}
                      </span>
                      <span className="rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                        {p.category}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium uppercase text-slate-700">
                        {p.difficulty}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-slate-900">{p.title}</h3>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      p.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {p.isActive ? 'Active' : 'Hidden'}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600 line-clamp-3">{p.content}</p>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span>
                    {p.wordCount} words • {p.charCount} chars
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      onClick={() => handleDeleteParagraph(p)}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </div>
              ))}
            </div>
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Typing Paragraph' : 'Add Typing Paragraph'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveParagraph} className="space-y-4">
          {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Title</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Language</label>
              <select
                value={form.language}
                onChange={(e) => setForm({ ...form, language: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="english">English</option>
                <option value="hindi">Hindi (हिंदी)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Category</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Difficulty</label>
              <select
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Paragraph Content (min 50 characters)
            </label>
            <textarea
              required
              rows={5}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Active (visible to students)
          </label>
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
              Save Paragraph
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={executeDelete}
        loading={deleting}
        error={deleteError}
        title={confirmDelete?.type === 'paragraph' ? 'Delete Typing Paragraph' : 'Delete Typing Report'}
        message={
          confirmDelete?.type === 'paragraph'
            ? `Delete typing paragraph "${confirmDelete?.label || ''}" and all typing reports recorded on it?`
            : `Delete typing report for "${confirmDelete?.label || ''}"? This cannot be undone.`
        }
      />
    </div>
  );
}
