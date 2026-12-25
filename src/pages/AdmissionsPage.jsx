import { useEffect, useState } from 'react';
import { UserCheck, Eye, CheckCircle2, XCircle, Clock, Trash2 } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { resolveMediaUrl } from '../api/client';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GradientLoader } from '../components/GradientLoader';

export function AdmissionsPage() {
  const [admissions, setAdmissions] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [remarks, setRemarks] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [confirmAdmission, setConfirmAdmission] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function loadAdmissions() {
    setLoading(true);
    try {
      const data = await adminApi.getAdmissions({
        status: statusFilter || undefined,
      });
      setAdmissions(data || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdmissions();
  }, [statusFilter]);

  function openReview(adm) {
    setSelected(adm);
    setRemarks(adm.remarks || '');
    setError('');
  }

  async function handleUpdateStatus(id, nextStatus) {
    setError('');
    setFeedback('');
    try {
      const res = await adminApi.updateAdmissionStatus(id, {
        status: nextStatus,
        remarks,
      });
      setFeedback(res.message || `Updated to ${nextStatus}`);
      setSelected(null);
      await loadAdmissions();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update status');
    }
  }

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-brand-600">
            <UserCheck className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Online Admissions</h2>
            <p className="text-sm text-slate-500">
              Review submitted student forms, documents &amp; approve batch enrollments.
            </p>
          </div>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="">All Applications</option>
          <option value="pending">Pending</option>
          <option value="under_review">Under Review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {feedback}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <GradientLoader message="Loading applications..." />
        ) : admissions.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">No admission applications found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Admission No</th>
                  <th className="px-4 py-3">Applicant</th>
                  <th className="px-4 py-3">Course &amp; Batch</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {admissions.map((a) => (
                  <tr key={a._id}>
                    <td className="px-4 py-3 font-bold text-brand-600">{a.admissionNumber}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{a.fullName}</p>
                      <p className="text-xs text-slate-500">{a.mobile} • {a.district}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p className="font-semibold text-slate-800">{a.courseId?.title}</p>
                      <p>{a.batchId?.name} ({a.batchId?.timing})</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                          a.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : a.status === 'rejected'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {a.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openReview(a)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" /> Review
                        </button>
                        <button
                          onClick={() => {
                            setDeleteError('');
                            setConfirmAdmission(a);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          title="Delete admission"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title="Review Admission Application" maxWidth="max-w-2xl">
        {selected && (
          <div className="space-y-4">
            {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-bold text-brand-600">{selected.admissionNumber}</p>
                <h3 className="text-lg font-bold text-slate-900">{selected.fullName}</h3>
                <p className="text-xs text-slate-500">Father: {selected.fatherName} • Mobile: {selected.mobile}</p>
              </div>
              {selected.photoUrl && (
                <img
                  src={resolveMediaUrl(selected.photoUrl)}
                  alt={selected.fullName}
                  className="h-16 w-16 rounded-xl object-cover border border-slate-200"
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs text-slate-600">
              <p>Course: <strong>{selected.courseId?.title}</strong></p>
              <p>Batch: <strong>{selected.batchId?.name}</strong></p>
              <p>Qualification: <strong>{selected.qualification}</strong></p>
              <p>DOB / Gender: <strong>{selected.dob} ({selected.gender})</strong></p>
              <p className="col-span-2">Address: <strong>{selected.address}, {selected.district}, {selected.state}</strong></p>
            </div>

            {selected.documentUrls?.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-700">Uploaded Documents:</p>
                <div className="flex flex-wrap gap-2">
                  {selected.documentUrls.map((url, idx) => (
                    <a
                      key={url}
                      href={resolveMediaUrl(url)}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-brand-600 hover:bg-slate-50"
                    >
                      Document {idx + 1}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Admin Remarks</label>
              <input
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Verification note or reason..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setDeleteError('');
                  setConfirmAdmission(selected);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleUpdateStatus(selected._id, 'under_review')}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Clock className="h-3.5 w-3.5" /> Under Review
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateStatus(selected._id, 'rejected')}
                  className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                >
                  <XCircle className="h-3.5 w-3.5" /> Reject
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateStatus(selected._id, 'approved')}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Enroll
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmAdmission)}
        onClose={() => setConfirmAdmission(null)}
        onConfirm={async () => {
          if (!confirmAdmission) return;
          setDeleting(true);
          setDeleteError('');
          try {
            await adminApi.deleteAdmission(confirmAdmission._id);
            if (selected?._id === confirmAdmission._id) setSelected(null);
            setConfirmAdmission(null);
            setFeedback('Admission deleted successfully.');
            await loadAdmissions();
          } catch (err) {
            setDeleteError(err.response?.data?.message || 'Failed to delete admission');
          } finally {
            setDeleting(false);
          }
        }}
        loading={deleting}
        error={deleteError}
        title="Delete Admission Application"
        message={`Delete admission "${confirmAdmission?.admissionNumber || ''}" (${confirmAdmission?.fullName || 'Applicant'})? If approved, their batch seat and course enrollment will also be removed.`}
      />
    </div>
  );
}
