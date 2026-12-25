import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, ClipboardList, Award, FileText, Megaphone, CheckCircle2, ArrowRight, BookOpen, CalendarClock, UserCheck } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { StatCard } from '../components/StatCard';
import { GradientLoader } from '../components/GradientLoader';

export function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .getDashboard()
      .then(setData)
      .catch((err) => setError(err.response?.data?.message || 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <GradientLoader size="lg" message="Loading dashboard metrics..." className="py-20" />;
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>
    );
  }

  const stats = data?.stats || {};
  const recentResults = data?.recentResults || [];

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-gradient-to-r from-brand-600 to-indigo-700 p-6 text-white shadow-lg">
        <div>
          <h2 className="text-2xl font-extrabold">Admin Overview</h2>
          <p className="mt-1 text-sm text-indigo-100">
            Monitor students, quizzes, typing reports, results, and study resources.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/typing"
            className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold text-white backdrop-blur hover:bg-white/25"
          >
            Typing Reports
          </Link>
          <Link
            to="/quizzes"
            className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-bold text-indigo-700 shadow-sm hover:bg-indigo-50"
          >
            Manage Quizzes <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          title="Total Students"
          value={stats.totalStudents ?? 0}
          subtitle={`${stats.activeStudents ?? 0} active accounts`}
          icon={Users}
          accent="indigo"
        />
        <StatCard
          title="Quizzes"
          value={stats.totalQuizzes ?? 0}
          subtitle={`${stats.publishedQuizzes ?? 0} published`}
          icon={ClipboardList}
          accent="sky"
        />
        <StatCard
          title="Quiz Submissions"
          value={stats.totalResults ?? 0}
          subtitle={`Overall pass rate: ${stats.passRate ?? 0}%`}
          icon={Award}
          accent="emerald"
        />
        <StatCard
          title="Pass Rate"
          value={`${stats.passRate ?? 0}%`}
          subtitle="Across all graded attempts"
          icon={CheckCircle2}
          accent="violet"
        />
        <StatCard
          title="Study Materials"
          value={stats.totalMaterials ?? 0}
          subtitle="Uploaded PDF notes"
          icon={FileText}
          accent="amber"
        />
        <StatCard
          title="Active Announcements"
          value={stats.totalAnnouncements ?? 0}
          subtitle="Visible to students"
          icon={Megaphone}
          accent="rose"
        />
        <StatCard
          title="Courses"
          value={stats.totalCourses ?? 0}
          subtitle="Published institute programs"
          icon={BookOpen}
          accent="indigo"
        />
        <StatCard
          title="Active Batches"
          value={stats.activeBatches ?? 0}
          subtitle={`${stats.availableSeats ?? 0} seats available`}
          icon={CalendarClock}
          accent="emerald"
        />
        <StatCard
          title="Pending Admissions"
          value={stats.pendingAdmissions ?? 0}
          subtitle="Awaiting admin review"
          icon={UserCheck}
          accent="amber"
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-base font-semibold text-slate-900">Recent Student Quiz Results</h3>
          <Link to="/results" className="text-sm font-medium text-brand-600 hover:text-brand-700">
            View all
          </Link>
        </div>

        {recentResults.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No student quiz attempts submitted yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3">Student</th>
                  <th className="px-6 py-3">Quiz</th>
                  <th className="px-6 py-3">Score</th>
                  <th className="px-6 py-3">Percentage</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentResults.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50">
                    <td className="px-6 py-3.5 font-medium text-slate-900">
                      {r.studentId?.fullName || 'Student'}
                      <div className="text-xs text-slate-400">{r.studentId?.mobile}</div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-700">{r.quizId?.title || 'Quiz'}</td>
                    <td className="px-6 py-3.5 font-medium">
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
                      {new Date(r.submittedAt).toLocaleDateString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
