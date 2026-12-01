import axios from "axios";
const api = axios.create({ baseURL: "/api", withCredentials: true, headers: { "Content-Type": "application/json" } });
api.interceptors.response.use(r => r, e => Promise.reject(e.response?.data || { message: e.message }));
export default api;