import { useEffect, useState } from 'react';
import { BookOpen, Plus, Pencil, Trash2, CheckCircle2 } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { Modal } from '../components/Modal';

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-brand-600';

const emptyCourse = {
  title: '',
  shortName: '',
  code: '',
  programType: 'other',
  durationLabel: '',
  totalFee: 0,
  registrationFee: 500,
  eligibility: '12th Pass',
  description: '',
  highlightsText: '',
  academicRuleNotes: '',
  isPublished: true,
};

export function CoursesPage() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyCourse);
  const [error, setError] = useState('');

  async function loadCourses() {
    setLoading(true);
    try {
      const data = await adminApi.getCourses();
      setCourses(data || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCourses();
  }, []);

  function openCreate() {
    setEditing(null);
    setForm(emptyCourse);
    setError('');
    setModalOpen(true);
  }

  function openEdit(c) {
    setEditing(c);
    setForm({
      title: c.title || '',
      shortName: c.shortName || '',
      code: c.code || '',
      programType: c.programType || 'other',
      durationLabel: c.durationLabel || '',
      totalFee: c.totalFee ?? 0,
      registrationFee: c.registrationFee ?? 0,
      eligibility: c.eligibility || '',
      description: c.description || '',
      highlightsText: (c.highlights || []).join('\n'),
      academicRuleNotes: c.academicRuleNotes || '',
      isPublished: c.isPublished !== false,
    });
    setError('');
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    const payload = {
      ...form,
      totalFee: Number(form.totalFee || 0),
      registrationFee: Number(form.registrationFee || 0),
      highlights: form.highlightsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    };
    try {
      if (editing) {
        await adminApi.updateCourse(editing._id, payload);
      } else {
        await adminApi.createCourse(payload);
      }
      setModalOpen(false);
      await loadCourses();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save course');
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this course?')) return;
    try {
      await adminApi.deleteCourse(id);
      await loadCourses();
    } catch (err) {
      alert(err.response?.data?.message || 'Could not delete course');
    }
  }

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-brand-600">
            <BookOpen className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Course Management</h2>
            <p className="text-sm text-slate-500">
              Manage MP CPCT, DCA, PGDCA &amp; custom programs shown on the public website.
            </p>
          </div>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" /> Add Course
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading courses...</div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {courses.map((c) => (
            <div key={c._id} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-extrabold text-brand-600">
                    {c.shortName || c.code}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      c.isPublished ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {c.isPublished ? 'Published' : 'Hidden'}
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">{c.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {c.durationLabel} • {(c.semesters || []).length} Semester/Module(s)
                  </p>
                </div>
                <p className="text-xs text-slate-600 line-clamp-3">{c.description}</p>
                <div className="space-y-1">
                  {(c.highlights || []).slice(0, 3).map((h) => (
                    <p key={h} className="flex items-center gap-1.5 text-xs text-slate-600">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">{h}</span>
                    </p>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                <div>
                  <p className="text-xs text-slate-500">Fee: ₹{c.totalFee}</p>
                  <p className="text-[11px] text-slate-400">Reg: ₹{c.registrationFee}</p>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => openEdit(c)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                    title="Edit course"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(c._id)}
                    className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                    title="Delete course"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Course' : 'Add Course'} maxWidth="max-w-2xl">
        <form onSubmit={handleSave} className="space-y-4">
          {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Course Title *</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Short Name</label>
              <input value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} placeholder="e.g. MP CPCT / DCA" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Program Type</label>
              <select value={form.programType} onChange={(e) => setForm({ ...form, programType: e.target.value })} className={inputClass}>
                <option value="cpct">MP CPCT</option>
                <option value="dca">DCA</option>
                <option value="pgdca">PGDCA</option>
                <option value="certificate">Certificate</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Duration *</label>
              <input required value={form.durationLabel} onChange={(e) => setForm({ ...form, durationLabel: e.target.value })} placeholder="e.g. 1 Year (2 Semesters)" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Total Fee (₹)</label>
              <input type="number" min="0" value={form.totalFee} onChange={(e) => setForm({ ...form, totalFee: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Registration Fee (₹)</label>
              <input type="number" min="0" value={form.registrationFee} onChange={(e) => setForm({ ...form, registrationFee: e.target.value })} className={inputClass} />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Eligibility</label>
            <input value={form.eligibility} onChange={(e) => setForm({ ...form, eligibility: e.target.value })} className={inputClass} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Description</label>
            <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputClass} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Highlights (One per line)</label>
            <textarea rows={3} value={form.highlightsText} onChange={(e) => setForm({ ...form, highlightsText: e.target.value })} className={inputClass} />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">University / Academic Rule Notes</label>
            <input value={form.academicRuleNotes} onChange={(e) => setForm({ ...form, academicRuleNotes: e.target.value })} className={inputClass} />
          </div>

          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} />
            Published on Public Website
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700">Save Course</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
