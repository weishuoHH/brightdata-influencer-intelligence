import axios from "axios";

const api = axios.create({ baseURL: "/api" });

// ─── Settings ─────────────────────────────────────
export const getSettings = () => api.get("/settings");
export const updateSetting = (key, value) => api.put("/settings", { key, value });
export const validateApiKey = () => api.post("/settings/validate-key");

// ─── Tasks ────────────────────────────────────────
export const getTasks = (params) => api.get("/tasks", { params });
export const createTask = (data) => api.post("/tasks", data);
export const updateTask = (id, data) => api.put(`/tasks/${id}`, data);
export const deleteTask = (id) => api.delete(`/tasks/${id}`);
export const rerunTask = (id) => api.post(`/tasks/${id}/rerun`);

// ─── Influencers ──────────────────────────────────
export const getInfluencers = (params) => api.get("/influencers", { params });
export const getInfluencer = (id) => api.get(`/influencers/${id}`);
export const rescoreInfluencer = (id) => api.post(`/influencers/${id}/rescore`);

// ─── Dashboard ────────────────────────────────────
export const getDashboard = () => api.get("/dashboard");

// ─── Competitors ──────────────────────────────────
export const getCompetitors = () => api.get("/competitors");
export const createCompetitor = (data) => api.post("/competitors", data);
export const deleteCompetitor = (id) => api.delete(`/competitors/${id}`);
export const getCampaigns = (id) => api.get(`/competitors/${id}/campaigns`);

// ─── Alerts ───────────────────────────────────────
export const getAlerts = (params) => api.get("/alerts", { params });
export const markAlertRead = (id) => api.put(`/alerts/${id}/read`);
export const markAllAlertsRead = () => api.put("/alerts/read-all");

// ─── Export ───────────────────────────────────────
export const exportInfluencers = (params) =>
  api.get("/export/influencers", { params, responseType: "blob" });

// ─── Clear All ────────────────────────────────────
export const clearAllData = () => api.delete("/clear-all");

export default api;
