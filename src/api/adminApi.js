import apiClient from './client';

export const adminApi = {
  // Auth
  login: (payload) => apiClient.post('/auth/login', payload).then((r) => r.data),
  refreshSession: () => apiClient.post('/auth/refresh').then((r) => r.data),

  // Dashboard
  getDashboard: () => apiClient.get('/admin/dashboard').then((r) => r.data.data),

  // Students
  getStudents: (params) => apiClient.get('/admin/students', { params }).then((r) => r.data.data),
  createStudent: (payload) => apiClient.post('/admin/students', payload).then((r) => r.data),
  getStudentDetails: (id) => apiClient.get(`/admin/students/${id}`).then((r) => r.data.data),
  updateStudentStatus: (id, isActive) =>
    apiClient.patch(`/admin/students/${id}/status`, { isActive }).then((r) => r.data),

  // Categories
  getCategories: () => apiClient.get('/admin/categories').then((r) => r.data.data),
  createCategory: (payload) => apiClient.post('/admin/categories', payload).then((r) => r.data),
  updateCategory: (id, payload) => apiClient.put(`/admin/categories/${id}`, payload).then((r) => r.data),
  deleteCategory: (id) => apiClient.delete(`/admin/categories/${id}`).then((r) => r.data),

  // Quizzes & Questions
  getQuizzes: (params) => apiClient.get('/admin/quizzes', { params }).then((r) => r.data.data),
  createQuiz: (payload) => apiClient.post('/admin/quizzes', payload).then((r) => r.data),
  updateQuiz: (id, payload) => apiClient.put(`/admin/quizzes/${id}`, payload).then((r) => r.data),
  togglePublishQuiz: (id, isPublished) =>
    apiClient.patch(`/admin/quizzes/${id}/publish`, { isPublished }).then((r) => r.data),
  deleteQuiz: (id) => apiClient.delete(`/admin/quizzes/${id}`).then((r) => r.data),

  getQuizQuestions: (quizId) =>
    apiClient.get(`/admin/quizzes/${quizId}/questions`).then((r) => r.data.data),
  addQuestion: (quizId, payload) =>
    apiClient.post(`/admin/quizzes/${quizId}/questions`, payload).then((r) => r.data),
  updateQuestion: (quizId, questionId, payload) =>
    apiClient.put(`/admin/quizzes/${quizId}/questions/${questionId}`, payload).then((r) => r.data),
  deleteQuestion: (quizId, questionId) =>
    apiClient.delete(`/admin/quizzes/${quizId}/questions/${questionId}`).then((r) => r.data),

  // Results & Exports
  getResults: (params) => apiClient.get('/admin/results', { params }).then((r) => r.data.data),
  getResultDetail: (id) => apiClient.get(`/results/${id}`).then((r) => r.data.data),
  exportResults: async (params) => {
    const response = await apiClient.get('/admin/results/export', {
      params,
      responseType: 'blob',
    });
    const ext = params.format === 'xlsx' ? 'xlsx' : 'csv';
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `dcc-quiz-results.${ext}`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  // Study Materials
  getStudyMaterials: (params) =>
    apiClient.get('/admin/study-materials', { params }).then((r) => r.data.data),
  createStudyMaterial: (formData) =>
    apiClient
      .post('/admin/study-materials', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data),
  updateStudyMaterial: (id, formData) =>
    apiClient
      .put(`/admin/study-materials/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data),
  deleteStudyMaterial: (id) =>
    apiClient.delete(`/admin/study-materials/${id}`).then((r) => r.data),

  // Announcements
  getAnnouncements: () => apiClient.get('/admin/announcements').then((r) => r.data.data),
  createAnnouncement: (payload) =>
    apiClient.post('/admin/announcements', payload).then((r) => r.data),
  updateAnnouncement: (id, payload) =>
    apiClient.put(`/admin/announcements/${id}`, payload).then((r) => r.data),
  deleteAnnouncement: (id) => apiClient.delete(`/admin/announcements/${id}`).then((r) => r.data),

  // Typing Practice & Reports
  getTypingParagraphs: () => apiClient.get('/admin/typing/paragraphs').then((r) => r.data.data),
  createTypingParagraph: (payload) =>
    apiClient.post('/admin/typing/paragraphs', payload).then((r) => r.data),
  updateTypingParagraph: (id, payload) =>
    apiClient.put(`/admin/typing/paragraphs/${id}`, payload).then((r) => r.data),
  deleteTypingParagraph: (id) =>
    apiClient.delete(`/admin/typing/paragraphs/${id}`).then((r) => r.data),
  getTypingResults: (params) =>
    apiClient.get('/admin/typing/results', { params }).then((r) => r.data.data),
  exportTypingResults: async (params) => {
    const response = await apiClient.get('/admin/typing/results/export', {
      params,
      responseType: 'blob',
    });
    const ext = params.format === 'xlsx' ? 'xlsx' : 'csv';
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `dcc-typing-reports.${ext}`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  // Live Classroom (WebRTC)
  getLiveSessions: () => apiClient.get('/admin/live-sessions').then((r) => r.data.data),
  startLiveSession: (payload) =>
    apiClient.post('/admin/live-sessions/start', payload).then((r) => r.data.data),
  stopLiveSession: (id) =>
    apiClient.post(`/admin/live-sessions/${id}/stop`).then((r) => r.data.data),
  updateLiveMediaState: (id, payload) =>
    apiClient.patch(`/admin/live-sessions/${id}/media-state`, payload).then((r) => r.data.data),
  getLiveParticipants: (id) =>
    apiClient.get(`/admin/live-sessions/${id}/participants`).then((r) => r.data.data),
  sendLiveSignal: (id, payload) =>
    apiClient.post(`/live-sessions/${id}/signal`, payload).then((r) => r.data.data),
  pollLiveSignals: (id) =>
    apiClient.get(`/live-sessions/${id}/signals`, { params: { peerId: 'admin' } }).then((r) => r.data.data),

  // Video Lectures (Category-wise YouTube URLs)
  getVideos: (params) => apiClient.get('/admin/videos', { params }).then((r) => r.data.data),
  createVideo: (payload) => apiClient.post('/admin/videos', payload).then((r) => r.data),
  updateVideo: (id, payload) => apiClient.put(`/admin/videos/${id}`, payload).then((r) => r.data),
  deleteVideo: (id) => apiClient.delete(`/admin/videos/${id}`).then((r) => r.data),

  // Center Contact & Support Settings
  getSettings: () => apiClient.get('/admin/settings').then((r) => r.data.data),
  updateSettings: (payload) => apiClient.put('/admin/settings', payload).then((r) => r.data),

  // Courses, Batches & Online Admissions
  getCourses: () => apiClient.get('/admin/courses').then((r) => r.data.data),
  createCourse: (payload) => apiClient.post('/admin/courses', payload).then((r) => r.data),
  updateCourse: (id, payload) => apiClient.put(`/admin/courses/${id}`, payload).then((r) => r.data),
  deleteCourse: (id) => apiClient.delete(`/admin/courses/${id}`).then((r) => r.data),

  getBatches: (params) => apiClient.get('/admin/batches', { params }).then((r) => r.data.data),
  createBatch: (payload) => apiClient.post('/admin/batches', payload).then((r) => r.data),
  updateBatch: (id, payload) => apiClient.put(`/admin/batches/${id}`, payload).then((r) => r.data),
  deleteBatch: (id) => apiClient.delete(`/admin/batches/${id}`).then((r) => r.data),

  getAdmissions: (params) => apiClient.get('/admin/admissions', { params }).then((r) => r.data.data),
  updateAdmissionStatus: (id, payload) =>
    apiClient.patch(`/admin/admissions/${id}/status`, payload).then((r) => r.data),
  deleteAdmission: (id) => apiClient.delete(`/admin/admissions/${id}`).then((r) => r.data),

  deleteStudent: (id) => apiClient.delete(`/admin/students/${id}`).then((r) => r.data),
  deleteResult: (id) => apiClient.delete(`/admin/results/${id}`).then((r) => r.data),
  deleteTypingResult: (id) => apiClient.delete(`/admin/typing/results/${id}`).then((r) => r.data),
  deleteLiveSession: (id) => apiClient.delete(`/admin/live-sessions/${id}`).then((r) => r.data),
};
