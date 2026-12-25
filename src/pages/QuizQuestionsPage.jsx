import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Pencil, Trash2, CheckCircle2 } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GradientLoader } from '../components/GradientLoader';

const emptyQuestion = {
  questionText: '',
  options: ['', '', '', ''],
  correctOptionIndex: 0,
  marks: 1,
  explanation: '',
};

export function QuizQuestionsPage() {
  const { quizId } = useParams();
  const [quiz, setQuiz] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyQuestion);
  const [error, setError] = useState('');
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function loadQuestions() {
    setLoading(true);
    try {
      const data = await adminApi.getQuizQuestions(quizId);
      setQuiz(data.quiz);
      setQuestions(data.questions);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadQuestions();
  }, [quizId]);

  function openAdd() {
    setEditing(null);
    setForm({ ...emptyQuestion, options: ['', '', '', ''] });
    setError('');
    setModalOpen(true);
  }

  function openEdit(q) {
    setEditing(q);
    setForm({
      questionText: q.questionText,
      options: [...q.options],
      correctOptionIndex: q.correctOptionIndex,
      marks: q.marks || 1,
      explanation: q.explanation || '',
    });
    setError('');
    setModalOpen(true);
  }

  function updateOption(idx, value) {
    const next = [...form.options];
    next[idx] = value;
    setForm({ ...form, options: next });
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await adminApi.updateQuestion(quizId, editing._id, form);
      } else {
        await adminApi.addQuestion(quizId, form);
      }
      setModalOpen(false);
      await loadQuestions();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save question');
    }
  }

  function handleDelete(questionId) {
    setDeleteError('');
    setDeleteId(questionId);
  }

  async function executeDelete() {
    if (!deleteId) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await adminApi.deleteQuestion(quizId, deleteId);
      setDeleteId(null);
      await loadQuestions();
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Failed to delete question');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="animate-fade-up space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link to="/quizzes" className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600">
            <ArrowLeft className="h-4 w-4" /> Back to Quizzes
          </Link>
          <h2 className="text-2xl font-bold text-slate-900">{quiz?.title || 'Quiz Questions'}</h2>
          {quiz && (
            <p className="text-sm text-slate-500">
              {quiz.categoryId?.name} • {questions.length} Questions • Total Marks: {quiz.totalMarks} • Passing:{' '}
              {quiz.passingMarks}
            </p>
          )}
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" /> Add Question
        </button>
      </div>

      {loading ? (
        <GradientLoader message="Loading questions..." />
      ) : questions.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No questions added yet. Add 4-option MCQs before publishing this quiz.
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q, index) => (
            <div key={q._id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                      Q{index + 1}
                    </span>
                    <span className="text-xs font-medium text-slate-500">{q.marks} mark(s)</span>
                  </div>
                  <p className="mt-2 font-medium text-slate-900">{q.questionText}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => openEdit(q)}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(q._id)}
                    className="rounded-lg bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {q.options.map((opt, optIdx) => {
                  const isCorrect = optIdx === q.correctOptionIndex;
                  return (
                    <div
                      key={optIdx}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                        isCorrect
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-medium'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="text-xs font-bold">{String.fromCharCode(65 + optIdx)}.</span>
                      <span className="flex-1">{opt}</span>
                      {isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                    </div>
                  );
                })}
              </div>
              {q.explanation && (
                <p className="mt-3 text-xs text-slate-500">
                  <span className="font-semibold text-slate-600">Explanation:</span> {q.explanation}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit MCQ Question' : 'Add MCQ Question'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && <div className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Question Text</label>
            <textarea
              required
              rows={2}
              value={form.questionText}
              onChange={(e) => setForm({ ...form, questionText: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-2.5">
            <label className="block text-sm font-medium text-slate-700">
              Options (Select the correct answer radio button)
            </label>
            {form.options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <input
                  type="radio"
                  name="correctOption"
                  checked={form.correctOptionIndex === idx}
                  onChange={() => setForm({ ...form, correctOptionIndex: idx })}
                />
                <span className="w-5 text-xs font-bold text-slate-500">{String.fromCharCode(65 + idx)}.</span>
                <input
                  type="text"
                  required
                  value={opt}
                  onChange={(e) => updateOption(idx, e.target.value)}
                  placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Marks</label>
              <input
                type="number"
                min={1}
                required
                value={form.marks}
                onChange={(e) => setForm({ ...form, marks: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">Explanation (Optional)</label>
              <input
                type="text"
                value={form.explanation}
                onChange={(e) => setForm({ ...form, explanation: e.target.value })}
                placeholder="Shown to students during answer review"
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
              {editing ? 'Update Question' : 'Add Question'}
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
        title="Delete Question"
        message="Are you sure you want to delete this MCQ question from the quiz?"
      />
    </div>
  );
}
