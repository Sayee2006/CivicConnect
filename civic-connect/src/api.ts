
import axios from "axios";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_BASE_URL ||
    "https://civicconnect-uasb.onrender.com",
  timeout: 120000,
});

export default api;
