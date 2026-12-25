import { useEffect, useState } from 'react';
import { BookOpen, Plus, Pencil, Trash2, CheckCircle2, X } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GradientLoader } from '../components/GradientLoader';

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
  semesters: [],
  cpctConfig: {
    englishTargetWpm: 30,
    hindiTargetWpm: 20,
    examRuleNotes: 'Configurable according to latest official MP CPCT guidelines.',
  },
};

export function CoursesPage() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyCourse);
  const [error, setError] = useState('');
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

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
      semesters: (c.semesters || []).map((sem) => ({
        semesterNumber: sem.semesterNumber || 1,
        title: sem.title || '',
        subjectsText: (sem.subjects || []).map((s) => s.name).join('\n'),
      })),
      cpctConfig: {
        englishTargetWpm: c.cpctConfig?.englishTargetWpm ?? 30,
        hindiTargetWpm: c.cpctConfig?.hindiTargetWpm ?? 20,
        examRuleNotes:
          c.cpctConfig?.examRuleNotes ||
          'Configurable according to latest official MP CPCT guidelines.',
      },
    });
    setError('');
    setModalOpen(true);
  }

  function addSemester() {
    const nextNum = form.semesters.length + 1;
    setForm({
      ...form,
      semesters: [
        ...form.semesters,
        { semesterNumber: nextNum, title: `Semester ${nextNum}`, subjectsText: '' },
      ],
    });
  }

  function updateSemester(idx, patch) {
    const next = [...form.semesters];
    next[idx] = { ...next[idx], ...patch };
    setForm({ ...form, semesters: next });
  }

  function removeSemester(idx) {
    const next = form.semesters
      .filter((_, i) => i !== idx)
      .map((s, i) => ({ ...s, semesterNumber: i + 1 }));
    setForm({ ...form, semesters: next });
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    const payload = {
      title: form.title,
      shortName: form.shortName,
      code: form.code,
      programType: form.programType,
      durationLabel: form.durationLabel,
      totalFee: Number(form.totalFee || 0),
      registrationFee: Number(form.registrationFee || 0),
      eligibility: form.eligibility,
      description: form.description,
      academicRuleNotes: form.academicRuleNotes,
      isPublished: form.isPublished,
      highlights: form.highlightsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      semesters: form.semesters
        .filter((s) => s.title.trim())
        .map((s, idx) => ({
          semesterNumber: idx + 1,
          title: s.title.trim(),
          subjects: s.subjectsText
            .split('\n')
            .map((name) => name.trim())
            .filter(Boolean)
            .map((name) => ({ name, hasPractical: true })),
        })),
      ...(form.programType === 'cpct'
        ? {
            cpctConfig: {
              englishTargetWpm: Number(form.cpctConfig?.englishTargetWpm || 30),
              hindiTargetWpm: Number(form.cpctConfig?.hindiTargetWpm || 20),
              examRuleNotes: form.cpctConfig?.examRuleNotes || '',
            },
          }
        : {}),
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

  function handleDelete(id) {
    setDeleteError('');
    setDeleteId(id);
  }

  async function executeDelete() {
    if (!deleteId) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminApi.deleteCourse(deleteId);
      setDeleteId(null);
      await loadCourses();
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Could not delete course');
    } finally {
      setDeleting(false);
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
              Configure MP CPCT, DCA, PGDCA syllabus, semesters, fees &amp; eligibility.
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
        <GradientLoader message="Loading courses..." />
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Course & Syllabus' : 'Add Course'} maxWidth="max-w-2xl">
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

          {form.programType === 'cpct' && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 space-y-3">
              <p className="text-xs font-bold text-brand-700">CPCT Speed &amp; Rule Configuration</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">English Target WPM</label>
                  <input
                    type="number"
                    min="10"
                    value={form.cpctConfig.englishTargetWpm}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        cpctConfig: { ...form.cpctConfig, englishTargetWpm: e.target.value },
                      })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-700">Hindi Target WPM</label>
                  <input
                    type="number"
                    min="10"
                    value={form.cpctConfig.hindiTargetWpm}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        cpctConfig: { ...form.cpctConfig, hindiTargetWpm: e.target.value },
                      })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
              <input
                value={form.cpctConfig.examRuleNotes}
                onChange={(e) =>
                  setForm({
                    ...form,
                    cpctConfig: { ...form.cpctConfig, examRuleNotes: e.target.value },
                  })
                }
                placeholder="CPCT rule notes..."
                className={inputClass}
              />
            </div>
          )}

          {/* Configurable Semesters / Modules Syllabus Builder */}
          <div className="space-y-3 rounded-xl border border-slate-200 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Configurable Semesters &amp; Subjects
              </span>
              <button
                type="button"
                onClick={addSemester}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-brand-600 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" /> Add Semester / Module
              </button>
            </div>
            {form.semesters.length === 0 ? (
              <p className="text-xs text-slate-400">No semesters configured yet. Click Add above.</p>
            ) : (
              form.semesters.map((sem, idx) => (
                <div key={idx} className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center gap-2">
                    <input
                      value={sem.title}
                      onChange={(e) => updateSemester(idx, { title: e.target.value })}
                      placeholder={`Semester ${idx + 1} Title`}
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => removeSemester(idx)}
                      className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                      title="Remove semester"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea
                    rows={3}
                    value={sem.subjectsText}
                    onChange={(e) => updateSemester(idx, { subjectsText: e.target.value })}
                    placeholder="Subjects in this semester (one subject per line)..."
                    className={inputClass}
                  />
                </div>
              ))
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Highlights (One per line)</label>
            <textarea rows={2} value={form.highlightsText} onChange={(e) => setForm({ ...form, highlightsText: e.target.value })} className={inputClass} />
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

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={executeDelete}
        loading={deleting}
        error={deleteError}
        title="Delete Course"
        message="Delete this course along with all of its batches, student admissions, and enrollments? This action cannot be undone."
      />
    </div>
  );
}
