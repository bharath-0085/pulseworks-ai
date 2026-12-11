import { createRoot } from 'react-dom/client'
import './index.css'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import App from './App.jsx'
import User from './components/User.jsx'
import Tasks from './components/Tasks.jsx'
import TaskDetails from './components/TaskDetails.jsx'
import HomeLayout from './components/HomeLayout.jsx'
import Login from './components/pages/login.jsx'
import Register from './components/pages/register.jsx'
import PublicLayout from './components/layout/publiclayout.jsx'
import axios from 'axios'

axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>
      <Route element={<HomeLayout />}>
        <Route path="/home" element={<App />} />
        <Route path="/workspaces" element={<App />} />
        <Route path="user" element={<User />} />
        <Route path="tasks" element={<Tasks />} />
        <Route path="tasks/:taskId" element={<TaskDetails />} />
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  </BrowserRouter>
)