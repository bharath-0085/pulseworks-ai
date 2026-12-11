import { useCallback, useEffect, useState } from "react";
import api from "./api";

const SOCKET_URL = "http://localhost:5000";

const readCurrentUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") ?? "{}");
  } catch {
    return {};
  }
};

const getInitials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "?";

const App = () => {
  const [workspaces, setWorkspaces] = useState([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState("");
  const [workspace, setWorkspace] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [memberEmail, setMemberEmail] = useState("");
  const [taskWorkspaceId, setTaskWorkspaceId] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskStatus, setTaskStatus] = useState("todo");
  const [liveState, setLiveState] = useState("connecting");
  const currentUser = readCurrentUser();

  const loadWorkspace = useCallback(async (workspaceId) => {
    const [workspaceResponse, taskResponse] = await Promise.all([
      api.get(`/api/workspaces/${workspaceId}`),
      api.get(`/api/workspaces/${workspaceId}/tasks`),
    ]);
    return { workspace: workspaceResponse.data, tasks: taskResponse.data };
  }, []);

  useEffect(() => {
    api
      .get("/api/workspaces")
      .then(({ data }) => {
        setWorkspaces(data);
        if (data.length > 0) {
          setSelectedWorkspaceId(data[0]._id);
          setTaskWorkspaceId(data[0]._id);
        }
      })
      .catch((requestError) => {
        setError(
          requestError.response?.data?.message ??
            "Unable to load workspaces. Check that the API server is running."
        );
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedWorkspaceId) return undefined;
    let active = true;
    loadWorkspace(selectedWorkspaceId)
      .then(({ workspace: loadedWorkspace, tasks: loadedTasks }) => {
        if (!active) return;
        setWorkspace(loadedWorkspace);
        setTasks(loadedTasks);
      })
      .catch((requestError) => {
        if (!active) return;
        setError(
          requestError.response?.data?.message ?? "Unable to load this workspace."
        );
      });
    return () => {
      active = false;
    };
  }, [loadWorkspace, selectedWorkspaceId]);

  useEffect(() => {
    if (!selectedWorkspaceId) return undefined;
    let active = true;
    let socket;

    const connect = () => {
      if (!active || !window.io) return;
      socket = window.io(SOCKET_URL, {
        auth: { token: localStorage.getItem("token") },
      });
      socket.on("connect", () => {
        setLiveState("connecting");
        socket.emit("workspace:join", selectedWorkspaceId, (result) => {
          if (!active) return;
          setLiveState(result?.error ? "offline" : "live");
        });
      });
      socket.on("connect_error", () => setLiveState("offline"));
      socket.on("disconnect", () => setLiveState("offline"));
      socket.on("workspace:task-changed", () => {
        loadWorkspace(selectedWorkspaceId)
          .then(({ workspace: loadedWorkspace, tasks: loadedTasks }) => {
            if (!active) return;
            setWorkspace(loadedWorkspace);
            setTasks(loadedTasks);
          })
          .catch((requestError) => {
            if (active) {
              setError(
                requestError.response?.data?.message ?? "Unable to refresh workspace tasks."
              );
            }
          });
      });
    };

    if (window.io) {
      connect();
    } else {
      let script = document.querySelector('script[data-socket-client="true"]');
      if (!script) {
        script = document.createElement("script");
        script.src = `${SOCKET_URL}/socket.io/socket.io.js`;
        script.async = true;
        script.dataset.socketClient = "true";
        document.head.appendChild(script);
      }
      script.addEventListener("load", connect, { once: true });
      script.addEventListener("error", () => setLiveState("offline"), { once: true });
    }

    return () => {
      active = false;
      if (socket) {
        socket.emit("workspace:leave", selectedWorkspaceId);
        socket.disconnect();
      }
    };
  }, [loadWorkspace, selectedWorkspaceId]);

  const createWorkspace = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const { data } = await api.post("/api/workspaces", { workspaceName });
      setWorkspaces((current) => [data, ...current]);
      setSelectedWorkspaceId(data._id);
      setTaskWorkspaceId(data._id);
      setWorkspaceName("");
      setNotice("Workspace created.");
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? "Unable to create workspace.");
    } finally {
      setSaving(false);
    }
  };

  const addMember = async (event) => {
    event.preventDefault();
    if (!workspace) return;
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const { data } = await api.post(
        `/api/workspaces/${workspace._id}/members`,
        { email: memberEmail }
      );
      setWorkspace((current) => ({
        ...current,
        members: current.members.some((member) => member._id === data._id)
          ? current.members
          : [...current.members, data],
      }));
      setMemberEmail("");
      setNotice(`${data.name} has been added to the workspace.`);
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? "Unable to add this member.");
    } finally {
      setSaving(false);
    }
  };

  const createTask = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      await api.post("/api/tasks", {
        title: taskTitle,
        description: taskDescription,
        status: taskStatus,
        owner: currentUser.name || currentUser.email || "Workspace member",
        workspaceId: taskWorkspaceId,
      });
      setTaskTitle("");
      setTaskDescription("");
      setTaskStatus("todo");
      if (taskWorkspaceId === selectedWorkspaceId) {
        const { workspace: loadedWorkspace, tasks: loadedTasks } =
          await loadWorkspace(selectedWorkspaceId);
        setWorkspace(loadedWorkspace);
        setTasks(loadedTasks);
      }
      setNotice(
        taskWorkspaceId === selectedWorkspaceId
          ? "Shared task created."
          : "Task created in the selected destination workspace."
      );
    } catch (requestError) {
      setError(requestError.response?.data?.message ?? "Unable to create the task.");
    } finally {
      setSaving(false);
    }
  };

  const visibleWorkspaces = workspaces.filter((item) =>
    item.workspaceName.toLowerCase().includes(search.toLowerCase())
  );
  const isAdmin = workspace?.role === "admin" ||
    workspace?.members?.some(
      (member) => member._id === currentUser._id && member.role === "admin"
    );

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-7 lg:px-9">
      <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Workspaces</h1>
          <p className="mt-1 text-sm text-muted">
            Share tasks and collaborate with people in each workspace.
          </p>
        </div>
        <label className="w-full max-w-sm">
          <span className="sr-only">Search workspaces</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search workspaces"
            className="w-full rounded-lg border border-border bg-white px-4 py-3 text-sm shadow-sm placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </label>
      </header>

      {error && (
        <p role="alert" className="mb-4 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-danger">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mb-4 rounded-lg border border-green-100 bg-green-50 p-3 text-sm text-green-700">
          {notice}
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="rounded-xl border border-border bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold text-foreground">Your workspaces</h2>
          {loading ? (
            <p className="text-sm text-muted">Loading workspaces...</p>
          ) : visibleWorkspaces.length ? (
            <div className="mb-5 space-y-2">
              {visibleWorkspaces.map((item) => (
                <button
                  type="button"
                  key={item._id}
                  onClick={() => {
                    setSelectedWorkspaceId(item._id);
                    setTaskWorkspaceId(item._id);
                    setError("");
                  }}
                  aria-pressed={selectedWorkspaceId === item._id}
                  className={`w-full rounded-lg border px-4 py-3 text-left transition ${
                    selectedWorkspaceId === item._id
                      ? "border-primary bg-blue-50 text-primary"
                      : "border-border hover:border-blue-200 hover:bg-slate-50"
                  }`}
                >
                  <span className="block font-semibold">{item.workspaceName}</span>
                  <span className="mt-1 block text-xs capitalize text-muted">{item.role}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="mb-5 rounded-lg bg-slate-50 p-4 text-sm text-muted">
              {search ? "No workspaces match your search." : "Create your first workspace to get started."}
            </p>
          )}

          <form onSubmit={createWorkspace} className="border-t border-border pt-5">
            <label className="mb-2 block text-sm font-semibold text-foreground" htmlFor="workspace-name">
              Create a workspace
            </label>
            <input
              id="workspace-name"
              required
              minLength={3}
              maxLength={120}
              value={workspaceName}
              onChange={(event) => setWorkspaceName(event.target.value)}
              placeholder="Workspace name"
              className="mb-3 w-full rounded-lg border border-border px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
            >
              {saving ? "Please wait..." : "Create workspace"}
            </button>
          </form>
        </aside>

        <section className="min-w-0">
          {!workspace ? (
            <div className="rounded-xl border border-dashed border-border bg-white px-6 py-16 text-center">
              <h2 className="font-semibold text-foreground">Select or create a workspace</h2>
              <p className="mt-2 text-sm text-muted">Your shared tasks and members will appear here.</p>
            </div>
          ) : (
            <div className="space-y-6">
              <section className="rounded-xl border border-border bg-white p-5 shadow-sm sm:p-7">
                <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-foreground">{workspace.workspaceName}</h2>
                    <p className="mt-1 text-sm text-muted">
                      {workspace.members.length} {workspace.members.length === 1 ? "member" : "members"}
                    </p>
                  </div>
                  <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                    liveState === "live"
                      ? "bg-green-50 text-green-700"
                      : "bg-slate-100 text-slate-600"
                  }`}>
                    <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-current" />
                    {liveState === "live" ? "Live updates on" : "Live updates unavailable"}
                  </span>
                </div>

                <div className="mb-7">
                  <h3 className="mb-3 text-sm font-semibold text-foreground">Members</h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {workspace.members.map((member) => (
                      <article key={member._id} className="flex items-center gap-3 rounded-lg border border-border p-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 text-sm font-semibold text-primary">
                          {getInitials(member.name)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-foreground">{member.name}</p>
                          <p className="truncate text-xs text-muted">{member.email}</p>
                        </div>
                        <span className="text-xs capitalize text-muted">{member.role}</span>
                      </article>
                    ))}
                  </div>
                </div>

                {isAdmin && (
                  <form onSubmit={addMember} className="flex flex-col gap-2 border-t border-border pt-5 sm:flex-row">
                    <label className="min-w-0 flex-1">
                      <span className="sr-only">Member email</span>
                      <input
                        type="email"
                        required
                        value={memberEmail}
                        onChange={(event) => setMemberEmail(event.target.value)}
                        placeholder="Add a member by email"
                        className="w-full rounded-lg border border-border px-3 py-2.5 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold text-foreground hover:bg-slate-50 disabled:opacity-60"
                    >
                      Add member
                    </button>
                  </form>
                )}
              </section>

              <section className="rounded-xl border border-border bg-white p-5 shadow-sm sm:p-7">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-foreground">Shared tasks</h3>
                    <p className="mt-1 text-sm text-muted">Tasks are visible to every member of their destination workspace.</p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-muted">
                    {tasks.length} {tasks.length === 1 ? "task" : "tasks"}
                  </span>
                </div>

                <form onSubmit={createTask} className="mb-6 grid gap-3 rounded-lg bg-slate-50 p-4 sm:grid-cols-2">
                  <label className="text-sm font-medium text-muted">
                    Task title
                    <input
                      required
                      value={taskTitle}
                      onChange={(event) => setTaskTitle(event.target.value)}
                      placeholder="What needs to be done?"
                      className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2.5 text-foreground"
                    />
                  </label>
                  <label className="text-sm font-medium text-muted">
                    Destination workspace
                    <select
                      required
                      value={taskWorkspaceId}
                      onChange={(event) => setTaskWorkspaceId(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2.5 text-foreground"
                    >
                      {workspaces.map((item) => (
                        <option key={item._id} value={item._id}>{item.workspaceName}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm font-medium text-muted sm:col-span-2">
                    Description
                    <textarea
                      rows={2}
                      value={taskDescription}
                      onChange={(event) => setTaskDescription(event.target.value)}
                      placeholder="Add a few details"
                      className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2.5 text-foreground"
                    />
                  </label>
                  <label className="text-sm font-medium text-muted">
                    Status
                    <select
                      value={taskStatus}
                      onChange={(event) => setTaskStatus(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2.5 text-foreground"
                    >
                      <option value="todo">To do</option>
                      <option value="in-progress">In progress</option>
                      <option value="done">Done</option>
                    </select>
                  </label>
                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={saving || workspaces.length === 0}
                      className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
                    >
                      {saving ? "Saving..." : "Create shared task"}
                    </button>
                  </div>
                </form>

                {tasks.length > 0 ? (
                  <div className="space-y-3">
                    {tasks.map((task) => (
                      <article key={task._id} className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border p-4">
                        <div>
                          <h4 className="font-semibold text-foreground">{task.title}</h4>
                          <p className="mt-1 text-sm text-muted">{task.description || "No description provided."}</p>
                          <p className="mt-2 text-xs text-muted">Assigned to {task.owner || "Unassigned"}</p>
                        </div>
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold capitalize text-primary">
                          {(task.status || "todo").replace("-", " ")}
                        </span>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
                    No shared tasks yet. Create one above to get started.
                  </p>
                )}
              </section>
            </div>
          )}
        </section>
      </div>
    </main>
  );
};

export default App;
