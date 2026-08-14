import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const client = axios.create({ baseURL: API });

client.interceptors.request.use((cfg) => {
  const token = localStorage.getItem("fitai_token");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

export default client;

export const setToken = (t) => {
  if (t) localStorage.setItem("fitai_token", t);
  else localStorage.removeItem("fitai_token");
};

export const getToken = () => localStorage.getItem("fitai_token");
