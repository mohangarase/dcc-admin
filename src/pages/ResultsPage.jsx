import { useEffect, useState } from 'react';
import { Search, Download, Eye, Trash2 } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GradientLoader } from '../components/GradientLoader';

export function ResultsPage() {
  const [results, setResults] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [search, setSearch] = useState('');
  const [quizId, setQuizId] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [confirmResult, setConfirmResult] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function loadResults() {
    setLoading(true);
    try {
      const [resList, quizList] = await Promise.all([
        adminApi.getResults({
          search: search || undefined,
          quizId: quizId || undefined,
          status: status || undefined,
        }),
        adminApi.getQuizzes(),
      ]);
      setResults(resList);
      setQuizzes(quizList);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadResults();
  }, [quizId, status]);

  async function openDetail(resultId) {
    const data = await adminApi.getResultDetail(resultId);
    setDetail(data);
    setDetailOpen(true);
  }

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Result Management</h2>
          <p className="text-sm text-slate-500">Filter student scores, inspect answers, and export CSV or Excel reports.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => adminApi.exportResults({ format: 'csv', search, quizId, status })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
          <button
            onClick={() => adminApi.exportResults({ format: 'xlsx', search, quizId, status })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" /> Export Excel
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadResults()}
            placeholder="Search student name, mobile, or quiz..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>
        <select
          value={quizId}
          onChange={(e) => setQuizId(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Quizzes</option>
          {quizzes.map((q) => (
            <option key={q._id} value={q._id}>
              {q.title}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="">All Outcomes</option>
          <option value="passed">Passed Only</option>
          <option value="failed">Failed Only</option>
        </select>
        <button
          onClick={loadResults}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          Apply
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <GradientLoader message="Loading results..." />
        ) : results.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No results match your current filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Student</th>
                  <th className="px-6 py-3">Quiz</th>
                  <th className="px-6 py-3">Marks</th>
                  <th className="px-6 py-3">Percentage</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Submitted</th>
                  <th className="px-6 py-3 text-right">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 font-medium text-slate-900">
                      {r.studentId?.fullName || 'Student'}
                      <div className="text-xs text-slate-400">{r.studentId?.mobile}</div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">{r.quizId?.title}</td>
                    <td className="px-6 py-3.5 font-semibold">
                      {r.obtainedMarks} / {r.totalMarks}
                    </td>
                    <td className="px-6 py-3.5">{r.percentage}%</td>
                    <td className="px-6 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          r.isPassed
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {r.isPassed ? 'PASS' : 'FAIL'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-slate-500">
                      {new Date(r.submittedAt).toLocaleString('en-IN')}
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openDetail(r._id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" /> Inspect
                        </button>
                        <button
                          onClick={() => {
                            setDeleteError('');
                            setConfirmResult(r);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                          title="Delete result"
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

      <Modal open={detailOpen} onClose={() => setDetailOpen(false)} title="Detailed Result Review" maxWidth="max-w-3xl">
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-4">
              <div>
                <p className="text-slate-500">Student</p>
                <p className="font-semibold">{detail.studentId?.fullName}</p>
              </div>
              <div>
                <p className="text-slate-500">Score</p>
                <p className="font-semibold">
                  {detail.obtainedMarks}/{detail.totalMarks} ({detail.percentage}%)
                </p>
              </div>
              <div>
                <p className="text-slate-500">Correct / Wrong</p>
                <p className="font-semibold">
                  {detail.correctCount} / {detail.incorrectCount}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Unattempted</p>
                <p className="font-semibold">{detail.unattemptedCount}</p>
              </div>
            </div>

            <div className="space-y-3">
              {detail.questionReviews?.map((qr, i) => (
                <div key={i} className="rounded-xl border border-slate-200 p-4 text-sm">
                  <p className="font-medium text-slate-900">
                    Q{i + 1}. {qr.questionText}
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {qr.options.map((opt, oIdx) => {
                      const isCorrect = oIdx === qr.correctOptionIndex;
                      const isSelected = oIdx === qr.selectedOptionIndex;
                      let cls = 'border-slate-200 bg-slate-50 text-slate-700';
                      if (isCorrect) cls = 'border-emerald-300 bg-emerald-50 text-emerald-900 font-medium';
                      else if (isSelected && !isCorrect) cls = 'border-rose-300 bg-rose-50 text-rose-800';
                      return (
                        <div key={oIdx} className={`rounded-lg border px-3 py-1.5 text-xs ${cls}`}>
                          {String.fromCharCode(65 + oIdx)}. {opt}{' '}
                          {isCorrect ? '(Correct)' : isSelected ? '(Selected)' : ''}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmResult)}
        onClose={() => setConfirmResult(null)}
        onConfirm={async () => {
          if (!confirmResult) return;
          setDeleting(true);
          setDeleteError('');
          try {
            await adminApi.deleteResult(confirmResult._id);
            setConfirmResult(null);
            await loadResults();
          } catch (err) {
            setDeleteError(err.response?.data?.message || 'Failed to delete result');
          } finally {
            setDeleting(false);
          }
        }}
        loading={deleting}
        error={deleteError}
        title="Delete Quiz Result"
        message={`Delete quiz result for "${confirmResult?.studentId?.fullName || 'Student'}" (${confirmResult?.quizId?.title || 'Quiz'})? This cannot be undone.`}
      />
    </div>
  );
}
