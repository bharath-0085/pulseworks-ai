import axios from "axios"
const api = axios.create({ baseURL: "http://localhost:5000/" })
// runs before every request: attach the token if we have one
api.interceptors.request.use((config) => {
    const token = localStorage.getItem("token")
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
})
// runs on every response: a 401 means the token is missing or expired
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem("token")
            window.location.href = "/login"
        }
        return Promise.reject(error)
    }
)
export default api