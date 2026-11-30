import axios from "axios";

const api = axios.create({
  baseURL: "https://civicconnect-uasb.onrender.com",
});

export default api;