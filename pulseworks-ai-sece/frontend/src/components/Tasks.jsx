import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../api";
import TaskForm from "./TaskForm";
import WorkspaceAISummary from "./WorkspaceAISummary";

const API_URL = "/api/tasks";
const getTaskId = (task) => task?._id ?? task?.id;

const toTaskFormData = ({ images = [], ...fields }) => {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => formData.append(key, value));
  images.forEach((image) => formData.append("images", image));
  return formData;
};

const Tasks = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [isFormOpen, setIsFormOpen] = useState(() =>
    Boolean(location.state?.editTask)
  );
  const [editingTask, setEditingTask] = useState(
    () => location.state?.editTask ?? null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    api
      .get(API_URL)
      .then(({ data }) => setTasks(data))
      .catch((requestError) => {
        setError(
          requestError.response?.data?.message ??
            "Unable to load tasks. Check that the API server is running."
        );
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!location.state?.editTask) return;
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  const closeForm = () => {
    setEditingTask(null);
    setIsFormOpen(false);
  };

  const handleSave = async (formData) => {
    setError("");
    const taskData = toTaskFormData(formData);

    try {
      if (editingTask) {
        const { data } = await api.put(
          `${API_URL}/${getTaskId(editingTask)}`,
          taskData
        );

        const updatedTask = data.task;
        setTasks((currentTasks) =>
          currentTasks.map((task) =>
            getTaskId(task) === getTaskId(updatedTask) ? updatedTask : task
          )
        );
      } else {
        const { data } = await api.post(API_URL, taskData);
        setTasks((currentTasks) => [...currentTasks, data]);
      }

      closeForm();
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ?? "Unable to save the task."
      );
    }
  };

  const handleDelete = async (task) => {
    if (!window.confirm(`Delete "${task.title}"?`)) return;

    setError("");

    try {
      await api.delete(`${API_URL}/${getTaskId(task)}`);
      setTasks((currentTasks) =>
        currentTasks.filter((currentTask) => getTaskId(currentTask) !== getTaskId(task))
      );

      if (getTaskId(editingTask) === getTaskId(task)) {
        closeForm();
      }
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ?? "Unable to delete the task."
      );
    }
  };

  const counts = {
    all: tasks.length,
    todo: tasks.filter((task) => task.status === "todo").length,
    "in-progress": tasks.filter((task) => task.status === "in-progress" || task.status === "Inprogress").length,
    done: tasks.filter((task) => task.status === "done").length,
  };

  const visibleTasks = tasks.filter((task) => {
    const matchesSearch = `${task.title} ${task.description ?? ""} ${task.owner ?? ""}`
      .toLowerCase()
      .includes(query.toLowerCase());
    const matchesStatus = statusFilter === "all" ||
      (statusFilter === "in-progress"
        ? task.status === "in-progress" || task.status === "Inprogress"
        : task.status === statusFilter);
    return matchesSearch && matchesStatus;
  });

  const statusStyles = {
    todo: "bg-slate-100 text-slate-700",
    "in-progress": "bg-blue-100 text-blue-700",
    Inprogress: "bg-blue-100 text-blue-700",
    done: "bg-green-100 text-green-700",
  };

  return (
    <div className="grid min-h-full grid-cols-1 xl:grid-cols-[minmax(0,1fr)_260px]">
      <main className="min-w-0 px-4 py-6 sm:px-7 lg:px-9">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Tasks</h1>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingTask(null);
              setIsFormOpen((isOpen) => !isOpen);
            }}
            className="rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors duration-200 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {isFormOpen ? "Close form" : "+ New task"}
          </button>
        </div>

        <div className="mb-5 flex flex-wrap gap-3">
          <label className="min-w-[220px] flex-1">
            <span className="sr-only">Search tasks</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search tasks, owners..."
              className="w-full rounded-lg border border-border bg-white px-4 py-2.5 text-sm text-foreground shadow-sm placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </label>
        </div>

        <div className="mb-5 flex flex-wrap gap-2" aria-label="Filter tasks by status">
          {[
            ["all", "All"],
            ["todo", "To do"],
            ["in-progress", "Doing"],
            ["done", "Done"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatusFilter(value)}
              aria-pressed={statusFilter === value}
              className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                statusFilter === value
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-white text-muted hover:border-primary hover:text-primary"
              }`}
            >
              {label} <span className="ml-1 opacity-70">{counts[value]}</span>
            </button>
          ))}
        </div>

        <WorkspaceAISummary />

        {error && <p role="alert" className="mb-4 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-danger">{error}</p>}

        {isFormOpen && (
          <TaskForm
            key={editingTask?._id ?? editingTask?.id ?? "new"}
            task={editingTask}
            onSubmit={handleSave}
            onCancel={closeForm}
          />
        )}

        {loading ? (
          <p className="rounded-xl border border-border bg-white p-8 text-center text-sm text-muted">Loading tasks...</p>
        ) : visibleTasks.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {visibleTasks.map((task) => (
              <article key={getTaskId(task)} className="rounded-xl border border-border bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <Link to={`/tasks/${getTaskId(task)}`} className="font-semibold leading-5 text-foreground transition-colors hover:text-primary hover:underline">
                    {task.title}
                  </Link>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusStyles[task.status] ?? "bg-slate-100 text-slate-700"}`}>
                    {(task.status ?? "todo").replace("-", " ")}
                  </span>
                </div>
                <p className="mb-5 min-h-10 text-sm leading-5 text-muted">
                  {task.description || "No description provided."}
                </p>
                {task.attachments?.length > 0 && (
                  <div className="mb-5 grid grid-cols-2 gap-2">
                    {task.attachments.map((attachment, index) => {
                      const imageUrl = attachment.secureUrl ?? attachment.secure_url;
                      if (!imageUrl) return null;

                      return (
                        <a
                          key={attachment.publicId ?? attachment.public_id ?? imageUrl}
                          href={imageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="overflow-hidden rounded-lg border border-border"
                        >
                          <img
                            src={imageUrl}
                            alt={`Attachment ${index + 1} for ${task.title}`}
                            loading="lazy"
                            className="aspect-video w-full object-cover"
                          />
                        </a>
                      );
                    })}
                  </div>
                )}
                <div className="mb-4 flex items-center justify-between border-t border-border pt-3 text-xs text-muted">
                  <span>{task.owner || "Unassigned"}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-muted">Task</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    to={`/tasks/${getTaskId(task)}`}
                    className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-medium text-primary transition-colors hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    View
                  </Link>
                  <button type="button" onClick={() => { setEditingTask(task); setIsFormOpen(true); }} className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-slate-50 hover:text-foreground">Edit</button>
                  <button type="button" onClick={() => handleDelete(task)} className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-danger transition-colors hover:bg-red-50">Delete</button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-white px-6 py-12 text-center">
            <p className="font-semibold text-slate-700">{query || statusFilter !== "all" ? "No matching tasks" : "Your task board is ready"}</p>
            <p className="mt-1 text-sm text-slate-500">{query || statusFilter !== "all" ? "Try another search or status filter." : "Create a task to get started."}</p>
          </div>
        )}
      </main>

      <aside className="border-t border-border bg-white px-5 py-6 xl:border-l xl:border-t-0">
        <h2 className="mb-1 font-bold text-foreground">Activity feed</h2>
        <p className="mb-5 text-xs text-muted">Recent workspace tasks</p>
        <div className="space-y-4">
          {tasks.slice(0, 6).map((task) => (
            <div key={getTaskId(task)} className="flex gap-3">
              <span className="mt-1 h-3 w-3 shrink-0 rounded-full bg-primary ring-4 ring-blue-100" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{task.title}</p>
                <p className="mt-1 text-xs capitalize text-muted">{(task.status ?? "todo").replace("-", " ")}</p>
                <div className="mt-2 h-1.5 w-28 rounded-full bg-slate-100" />
              </div>
            </div>
          ))}
          {!loading && tasks.length === 0 && <p className="text-sm text-slate-500">No recent activity.</p>}
        </div>
      </aside>
    </div>
  );
};

export default Tasks;
