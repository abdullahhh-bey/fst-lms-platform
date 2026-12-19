import { request } from './authApi.js';

const get = (path, query) => request(path, { method: 'GET', query });
const post = (path, body) => request(path, { body });
const put = (path, body) => request(path, { method: 'PUT', body });
const del = (path) => request(path, { method: 'DELETE' });

async function upload(path, form) {
  const response = await fetch(path, { method: 'POST', credentials: 'include', headers: { Accept: 'application/json' }, body: form });
  let data = {};
  try { data = await response.json(); } catch { data = {}; }
  if (!response.ok) {
    const error = new Error(data.message || 'Request failed.');
    error.status = response.status;
    error.fields = data.fields || {};
    throw error;
  }
  return data;
}

export const teacherApi = {
  profile: () => get('/api/teacher/profile'),
  updateProfile: (body) => put('/api/teacher/profile', body),
  dashboard: () => get('/api/teacher/dashboard'),
  classes: () => get('/api/teacher/classes'),
  directory: () => get('/api/teacher/directory'),
  section: (id) => get(`/api/teacher/sections/${id}`),
  createLesson: (sectionId, body) => post(`/api/teacher/sections/${sectionId}/lessons`, body),
  updateLesson: (id, body) => put(`/api/teacher/lessons/${id}`, body),
  moveLesson: (id, direction) => post(`/api/teacher/lessons/${id}/move`, { direction }),
  deleteLesson: (id) => del(`/api/teacher/lessons/${id}`),
  addMaterial: (form) => upload('/api/teacher/materials', form),
  deleteMaterial: (id) => del(`/api/teacher/materials/${id}`),
  materialFile: (id) => `/api/teacher/materials/${id}/file`,
  assignments: () => get('/api/teacher/assignments'),
  assignment: (id) => get(`/api/teacher/assignments/${id}`),
  createAssignment: (body) => post('/api/teacher/assignments', body),
  updateAssignment: (id, body) => put(`/api/teacher/assignments/${id}`, body),
  deleteAssignment: (id) => del(`/api/teacher/assignments/${id}`),
  gradeSubmission: (id, body) => post(`/api/teacher/assignments/${id}/grade`, body),
  submissionFile: (id, studentId) => `/api/teacher/assignments/${id}/submissions/${studentId}/file`,
  quizzes: () => get('/api/teacher/quizzes'),
  quiz: (id) => get(`/api/teacher/quizzes/${id}`),
  createQuiz: (body) => post('/api/teacher/quizzes', body),
  updateQuiz: (id, body) => put(`/api/teacher/quizzes/${id}`, body),
  deleteQuiz: (id) => del(`/api/teacher/quizzes/${id}`),
  setQuizStatus: (id, status) => post(`/api/teacher/quizzes/${id}/status`, { status }),
  saveQuestion: (id, body) => post(`/api/teacher/quizzes/${id}/questions`, body),
  deleteQuestion: (id, questionId) => del(`/api/teacher/quizzes/${id}/questions/${questionId}`),
  attempt: (id, studentId) => get(`/api/teacher/quizzes/${id}/attempts/${studentId}`),
  gradeAnswer: (id, studentId, body) => post(`/api/teacher/quizzes/${id}/attempts/${studentId}/grade`, body),
  announcements: () => get('/api/teacher/announcements'),
  postAnnouncement: (body) => post('/api/teacher/announcements', body),
  conversations: () => get('/api/teacher/queries'),
  conversation: (studentId) => get(`/api/teacher/queries/${studentId}`),
  sendMessage: (studentId, body) => post(`/api/teacher/queries/${studentId}`, body),
  adminConversation: () => get('/api/teacher/queries/admin'),
  sendAdminMessage: (body) => post('/api/teacher/queries/admin', body),
  attendance: (sectionId, lessonId, date) => get(`/api/teacher/sections/${sectionId}/classes/${lessonId}/attendance`, { date }),
  attendanceHistory: (sectionId, lessonId) => get(`/api/teacher/sections/${sectionId}/classes/${lessonId}/attendance/history`),
  saveAttendance: (sectionId, lessonId, body) => put(`/api/teacher/sections/${sectionId}/classes/${lessonId}/attendance`, body),
  meetings: () => get('/api/teacher/meetings'),
  createMeeting: (body) => post('/api/teacher/meetings', body),
  createModuleMeeting: (sectionId, body) => post(`/api/teacher/sections/${sectionId}/meetings`, body),
  meetingRoom: (id) => get(`/api/teacher/meetings/${id}`),
  startMeeting: (id) => post(`/api/teacher/meetings/${id}/start`),
  requestJoin: (id) => post(`/api/teacher/meetings/${id}/request-access`),
  joinMeeting: (id) => post(`/api/teacher/meetings/${id}/join`),
  leaveMeeting: (id) => post(`/api/teacher/meetings/${id}/leave`),
  endMeeting: (id) => post(`/api/teacher/meetings/${id}/end`)
};
