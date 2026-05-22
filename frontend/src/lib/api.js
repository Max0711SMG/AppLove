import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const api = axios.create({ baseURL: API });

export const fileUrl = (path) => `${API}/files/${path}`;

// ===== Minifigures =====
export const listMinifigures = (params) => api.get("/minifigures", { params }).then((r) => r.data);
export const getMinifigure = (id) => api.get(`/minifigures/${id}`).then((r) => r.data);
export const createMinifigure = (data) => api.post("/minifigures", data).then((r) => r.data);
export const updateMinifigure = (id, data) => api.put(`/minifigures/${id}`, data).then((r) => r.data);
export const deleteMinifigure = (id) => api.delete(`/minifigures/${id}`).then((r) => r.data);

// ===== Upload =====
export const uploadImage = (file) => {
  const fd = new FormData();
  fd.append("file", file);
  return api.post("/upload", fd, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data);
};

// ===== Collections =====
export const listCollections = () => api.get("/collections").then((r) => r.data);
export const getCollection = (id) => api.get(`/collections/${id}`).then((r) => r.data);
export const createCollection = (data) => api.post("/collections", data).then((r) => r.data);
export const updateCollection = (id, data) => api.put(`/collections/${id}`, data).then((r) => r.data);
export const deleteCollection = (id) => api.delete(`/collections/${id}`).then((r) => r.data);

// ===== Expenses =====
export const listExpenses = (params) => api.get("/expenses", { params }).then((r) => r.data);
export const createExpense = (data) => api.post("/expenses", data).then((r) => r.data);
export const updateExpense = (id, data) => api.put(`/expenses/${id}`, data).then((r) => r.data);
export const deleteExpense = (id) => api.delete(`/expenses/${id}`).then((r) => r.data);

// ===== Analytics =====
const params2 = (range) => {
  if (!range) return {};
  const o = {};
  if (range.start) o.start_date = range.start;
  if (range.end) o.end_date = range.end;
  return o;
};

export const getSummary = (range) => api.get("/analytics/summary", { params: params2(range) }).then((r) => r.data);
export const getTimeseries = (range, granularity = "month") =>
  api.get("/analytics/timeseries", { params: { ...params2(range), granularity } }).then((r) => r.data);
export const getByTheme = (range) => api.get("/analytics/by-theme", { params: params2(range) }).then((r) => r.data);
export const getByPlatform = (range) => api.get("/analytics/by-platform", { params: params2(range) }).then((r) => r.data);
export const getBestSellers = (limit = 5, range) =>
  api.get("/analytics/best-sellers", { params: { limit, ...params2(range) } }).then((r) => r.data);
export const getThemes = () => api.get("/themes").then((r) => r.data);

// ===== Report =====
export const getReport = (range) => api.get("/report", { params: params2(range) }).then((r) => r.data);

export default api;
