import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const api = axios.create({ baseURL: API });

export const fileUrl = (path) => `${API}/files/${path}`;

export const listMinifigures = (params) => api.get("/minifigures", { params }).then((r) => r.data);
export const getMinifigure = (id) => api.get(`/minifigures/${id}`).then((r) => r.data);
export const createMinifigure = (data) => api.post("/minifigures", data).then((r) => r.data);
export const updateMinifigure = (id, data) => api.put(`/minifigures/${id}`, data).then((r) => r.data);
export const deleteMinifigure = (id) => api.delete(`/minifigures/${id}`).then((r) => r.data);

export const uploadImage = (file) => {
  const fd = new FormData();
  fd.append("file", file);
  return api.post("/upload", fd, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data);
};

export const getSummary = () => api.get("/analytics/summary").then((r) => r.data);
export const getTimeseries = () => api.get("/analytics/timeseries").then((r) => r.data);
export const getByTheme = () => api.get("/analytics/by-theme").then((r) => r.data);
export const getByPlatform = () => api.get("/analytics/by-platform").then((r) => r.data);
export const getBestSellers = (limit = 5) => api.get("/analytics/best-sellers", { params: { limit } }).then((r) => r.data);
export const getThemes = () => api.get("/themes").then((r) => r.data);

export default api;
