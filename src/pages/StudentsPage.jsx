import { useEffect, useState } from 'react';
import { Search, Eye, UserCheck, UserX, UserPlus, Trash2 } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GradientLoader } from '../components/GradientLoader';

export function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedDetails, setSelectedDetails] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [newStudent, setNewStudent] = useState({ fullName: '', mobile: '', password: '' });
  const [addError, setAddError] = useState('');
  const [confirmStudent, setConfirmStudent] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function loadStudents() {
    setLoading(true);
    try {
      const data = await adminApi.getStudents({
        search: search || undefined,
        status: statusFilter || undefined,
      });
      setStudents(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStudents();
  }, [statusFilter]);

  async function handleToggleStatus(student) {
    await adminApi.updateStudentStatus(student._id, !student.isActive);
    await loadStudents();
  }

  async function handleViewDetails(studentId) {
    const details = await adminApi.getStudentDetails(studentId);
    setSelectedDetails(details);
    setDetailsOpen(true);
  }

  async function executeDeleteStudent() {
    if (!confirmStudent) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminApi.deleteStudent(confirmStudent._id);
      setConfirmStudent(null);
      await loadStudents();
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Failed to delete student');
    } finally {
      setDeleting(false);
    }
  }

  async function handleCreateStudent(e) {
    e.preventDefault();
    setAddError('');
    try {
      await adminApi.createStudent(newStudent);
      setAddOpen(false);
      setNewStudent({ fullName: '', mobile: '', password: '' });
      await loadStudents();
    } catch (err) {
      setAddError(err.response?.data?.message || 'Failed to add student');
    }
  }

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Student Management</h2>
          <p className="text-sm text-slate-500">View registered students, inspect quiz history, and manage access.</p>
        </div>
        <button
          onClick={() => {
            setAddError('');
            setAddOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          <UserPlus className="h-4 w-4" /> Add Student
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadStudents()}
            placeholder="Search by student name or mobile..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand-600 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="inactive">Deactivated Only</option>
        </select>
        <button
          onClick={loadStudents}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          Search
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <GradientLoader message="Loading students..." />
        ) : students.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No students found matching your filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Student Name</th>
                  <th className="px-6 py-3">Mobile</th>
                  <th className="px-6 py-3">Attempts</th>
                  <th className="px-6 py-3">Avg Score</th>
                  <th className="px-6 py-3">Registered</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((s) => (
                  <tr key={s._id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 font-medium text-slate-900">{s.fullName}</td>
                    <td className="px-6 py-3.5 text-slate-600">{s.mobile}</td>
                    <td className="px-6 py-3.5">{s.attemptsCount}</td>
                    <td className="px-6 py-3.5">{s.averagePercentage}%</td>
                    <td className="px-6 py-3.5 text-slate-500">
                      {new Date(s.createdAt).toLocaleDateString('en-IN')}
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          s.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {s.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => handleViewDetails(s._id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" /> Details
                        </button>
                        <button
                          onClick={() => handleToggleStatus(s)}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium ${
                            s.isActive
                              ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                              : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          {s.isActive ? (
                            <>
                              <UserX className="h-3.5 w-3.5" /> Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5" /> Activate
                            </>
                          )}
                        </button>
                        <button
                          onClick={() => {
                            setDeleteError('');
                            setConfirmStudent(s);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                          title="Delete student permanently"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        title="Student Profile & Quiz History"
        maxWidth="max-w-2xl"
      >
        {selectedDetails && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 text-sm">
              <div>
                <p className="text-slate-500">Full Name</p>
                <p className="font-semibold text-slate-900">{selectedDetails.student.fullName}</p>
              </div>
              <div>
                <p className="text-slate-500">Mobile Number</p>
                <p className="font-semibold text-slate-900">{selectedDetails.student.mobile}</p>
              </div>
              <div>
                <p className="text-slate-500">Registered On</p>
                <p className="font-medium text-slate-700">
                  {new Date(selectedDetails.student.createdAt).toLocaleDateString('en-IN')}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Account Status</p>
                <p className="font-medium text-slate-700">
                  {selectedDetails.student.isActive ? 'Active' : 'Deactivated'}
                </p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-sm font-semibold text-slate-800">Completed Quizzes</h4>
              {selectedDetails.results.length === 0 ? (
                <p className="text-sm text-slate-500">No quizzes attempted yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {selectedDetails.results.map((r) => (
                    <div key={r._id} className="flex items-center justify-between px-4 py-3 text-sm">
                      <div>
                        <p className="font-medium text-slate-900">{r.quizId?.title || 'Quiz'}</p>
                        <p className="text-xs text-slate-500">
                          {new Date(r.submittedAt).toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold text-slate-900">
                          {r.obtainedMarks}/{r.totalMarks} ({r.percentage}%)
                        </p>
                        <span
                          className={`text-xs font-medium ${
                            r.isPassed ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {r.isPassed ? 'PASS' : 'FAIL'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Register New Student">
        <form onSubmit={handleCreateStudent} className="space-y-4">
          {addError && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{addError}</div>}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Student Full Name</label>
            <input
              type="text"
              required
              value={newStudent.fullName}
              onChange={(e) => setNewStudent({ ...newStudent, fullName: e.target.value })}
              placeholder="e.g. Rahul Sharma"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Mobile Number (10 digits)</label>
            <input
              type="tel"
              required
              value={newStudent.mobile}
              onChange={(e) => setNewStudent({ ...newStudent, mobile: e.target.value })}
              placeholder="e.g. 9876543210"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Initial Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={newStudent.password}
              onChange={(e) => setNewStudent({ ...newStudent, password: e.target.value })}
              placeholder="Minimum 6 characters"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Add Student
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmStudent)}
        onClose={() => setConfirmStudent(null)}
        onConfirm={executeDeleteStudent}
        loading={deleting}
        error={deleteError}
        title="Delete Student Account"
        message={`Are you sure you want to permanently delete "${confirmStudent?.fullName || 'this student'}" (${confirmStudent?.mobile || ''})? All enrollments, quiz attempts, results, typing reports, and notifications for this student will be removed.`}
      />
    </div>
  );
}
