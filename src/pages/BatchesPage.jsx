import { useEffect, useState } from 'react';
import { CalendarClock, Plus, Pencil, Trash2, Users } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GradientLoader } from '../components/GradientLoader';

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-brand-600';

const emptyBatch = {
  courseId: '',
  name: '',
  code: '',
  startDate: '',
  endDate: '',
  timing: '',
  daysOfWeek: 'Mon - Sat',
  maxCapacity: 30,
  roomName: 'Lab 1',
  status: 'active',
};

export function BatchesPage() {
  const [batches, setBatches] = useState([]);
  const [courses, setCourses] = useState([]);
  const [filterCourseId, setFilterCourseId] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyBatch);
  const [error, setError] = useState('');
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function loadAll() {
    setLoading(true);
    try {
      const [bData, cData] = await Promise.all([
        adminApi.getBatches({ courseId: filterCourseId || undefined }),
        adminApi.getCourses(),
      ]);
      setBatches(bData || []);
      setCourses(cData || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [filterCourseId]);

  function openCreate() {
    setEditing(null);
    setForm({
      ...emptyBatch,
      courseId: filterCourseId || courses[0]?._id || '',
      startDate: new Date().toISOString().slice(0, 10),
    });
    setError('');
    setModalOpen(true);
  }

  function openEdit(b) {
    setEditing(b);
    setForm({
      courseId: b.courseId?._id || b.courseId || '',
      name: b.name || '',
      code: b.code || '',
      startDate: b.startDate ? new Date(b.startDate).toISOString().slice(0, 10) : '',
      endDate: b.endDate ? new Date(b.endDate).toISOString().slice(0, 10) : '',
      timing: b.timing || '',
      daysOfWeek: b.daysOfWeek || 'Mon - Sat',
      maxCapacity: b.maxCapacity || 30,
      roomName: b.roomName || 'Lab 1',
      status: b.status || 'active',
    });
    setError('');
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    try {
      const payload = { ...form, maxCapacity: Number(form.maxCapacity) };
      if (editing) {
        await adminApi.updateBatch(editing._id, payload);
      } else {
        await adminApi.createBatch(payload);
      }
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save batch');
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
      await adminApi.deleteBatch(deleteId);
      setDeleteId(null);
      await loadAll();
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Failed to delete batch');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <CalendarClock className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Batch Management</h2>
            <p className="text-sm text-slate-500">
              Create course batches, configure timings, seat capacity &amp; track availability.
            </p>
          </div>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" /> Create Batch
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={filterCourseId}
          onChange={(e) => setFilterCourseId(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="">All Courses</option>
          {courses.map((c) => (
            <option key={c._id} value={c._id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <GradientLoader message="Loading batches..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Batch</th>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Timing &amp; Lab</th>
                  <th className="px-4 py-3">Seats</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {batches.map((b) => (
                  <tr key={b._id}>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{b.name}</p>
                      <p className="text-xs text-slate-500">
                        {b.code} • Starts {new Date(b.startDate).toLocaleDateString()}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                      {b.courseId?.title}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p>{b.timing}</p>
                      <p className="text-slate-400">{b.daysOfWeek} • {b.roomName}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-brand-600">
                        <Users className="h-3.5 w-3.5" /> {b.enrolledCount || 0} / {b.maxCapacity} ({b.availableSeats} free)
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold uppercase text-slate-700">
                        {b.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <button onClick={() => openEdit(b)} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button onClick={() => handleDelete(b._id)} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Batch' : 'Create Batch'}>
        <form onSubmit={handleSave} className="space-y-4">
          {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Course *</label>
            <select required value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} className={inputClass}>
              <option value="">Select Course</option>
              {courses.map((c) => (
                <option key={c._id} value={c._id}>{c.title}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Batch Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="CPCT Morning Batch" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Batch Code</label>
              <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="CPCT-M2" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Start Date *</label>
              <input required type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">End Date</label>
              <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Class Timing *</label>
              <input required value={form.timing} onChange={(e) => setForm({ ...form, timing: e.target.value })} placeholder="08:00 AM - 09:30 AM" className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Max Capacity *</label>
              <input required type="number" min="1" value={form.maxCapacity} onChange={(e) => setForm({ ...form, maxCapacity: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Room / Lab</label>
              <input value={form.roomName} onChange={(e) => setForm({ ...form, roomName: e.target.value })} className={inputClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className={inputClass}>
                <option value="upcoming">Upcoming</option>
                <option value="active">Active</option>
                <option value="full">Full</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Cancel</button>
            <button type="submit" className="rounded-xl bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-700">Save Batch</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        onConfirm={executeDelete}
        loading={deleting}
        error={deleteError}
        title="Delete Batch"
        message="Delete this batch along with its admissions and enrollments? This action cannot be undone."
      />
    </div>
  );
}
