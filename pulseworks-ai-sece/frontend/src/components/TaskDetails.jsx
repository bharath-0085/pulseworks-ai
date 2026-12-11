import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../api";

const API_URL = "/api/tasks";

const statusClasses = {
  todo: "bg-slate-100 text-slate-700",
  "in-progress": "bg-blue-100 text-blue-700",
  done: "bg-green-100 text-green-700",
};

const statusLabels = {
  todo: "To do",
  "in-progress": "In progress",
  done: "Done",
};

const getAttachmentUrl = (attachment) =>
  attachment.secureUrl ?? attachment.secure_url ?? attachment.url ?? "";

const getAttachmentName = (attachment, index) => {
  const name =
    attachment.originalName ??
    attachment.fileName ??
    attachment.name ??
    attachment.publicId ??
    attachment.public_id ??
    getAttachmentUrl(attachment).split(/[?#]/)[0].split("/").pop();

  return String(name || `Attachment ${index + 1}`).split(/[\\/]/).pop();
};

const isImageAttachment = (attachment, name, url) => {
  const mimeType = String(
    attachment.mimeType ??
      attachment.contentType ??
      attachment.fileType ??
      attachment.type ??
      ""
  ).toLowerCase();
  if (mimeType.startsWith("image/")) return true;
  if (mimeType) return false;

  const format = String(attachment.format ?? "").toLowerCase();
  if (["avif", "bmp", "gif", "jpeg", "jpg", "png", "svg", "webp"].includes(format)) {
    return true;
  }
  if (format) return false;

  if (/\.(avif|bmp|gif|jpe?g|png|svg|webp)(?:[?#].*)?$/i.test(`${name} ${url}`)) {
    return true;
  }
  if (/\.[a-z0-9]{2,8}(?:[?#].*)?$/i.test(`${name} ${url}`)) {
    return false;
  }

  return !attachment.fileName && !attachment.originalName && !attachment.name;
};

const formatFileSize = (size) => {
  const bytes = Number(size);
  if (!Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes < 1024) return `${bytes} B`;

  const units = ["KB", "MB", "GB"];
  let value = bytes;
  let unitIndex = -1;
  do {
    value /= 1024;
    unitIndex += 1;
  } while (value >= 1024 && unitIndex < units.length - 1);

  return `${value.toFixed(1)} ${units[unitIndex]}`;
};

const TaskDetails = () => {
  const { taskId } = useParams();
  const navigate = useNavigate();
  const [request, setRequest] = useState({
    taskId: null,
    task: null,
    error: "",
  });
  const [analysis, setAnalysis] = useState({
    taskId: null,
    result: "",
    error: "",
    isLoading: false,
  });
  const [promptState, setPromptState] = useState({
    taskId: null,
    value: "",
  });

  useEffect(() => {
    let isCurrentRequest = true;

    api
      .get(`${API_URL}/${taskId}`)
      .then(({ data }) => {
        if (isCurrentRequest) {
          setRequest({ taskId, task: data, error: "" });
        }
      })
      .catch((requestError) => {
        if (isCurrentRequest) {
          setRequest({
            taskId,
            task: null,
            error:
              requestError.response?.data?.message ??
              "Unable to load task details.",
          });
        }
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [taskId]);

  const generateAnalysis = async (event) => {
    event.preventDefault();
    const prompt = (
      promptState.taskId === taskId ? promptState.value : ""
    ).trim();

    if (!prompt) {
      setAnalysis({
        taskId,
        result: "",
        error: "Enter a prompt for the task analysis.",
        isLoading: false,
      });
      return;
    }

    setAnalysis((current) => ({
      taskId,
      result: current.taskId === taskId ? current.result : "",
      error: "",
      isLoading: true,
    }));

    try {
      const { data } = await api.post(
        `/api/ai/analyse/${encodeURIComponent(taskId)}`,
        { prompt }
      );
      setAnalysis({
        taskId,
        result: data.result,
        error: "",
        isLoading: false,
      });
    } catch (requestError) {
      setAnalysis({
        taskId,
        result: "",
        error:
          requestError.response?.data?.message ??
          "Unable to generate AI analysis. Please try again.",
        isLoading: false,
      });
    }
  };

  const isCurrentTask = request.taskId === taskId;
  const task = isCurrentTask ? request.task : null;
  const error = isCurrentTask ? request.error : "";
  const loading = !isCurrentTask;
  const taskAnalysis =
    analysis.taskId === taskId
      ? analysis
      : { result: "", error: "", isLoading: false };
  const analysisPrompt =
    promptState.taskId === taskId ? promptState.value : "";

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-7 lg:px-9">
      <Link
        to="/tasks"
        className="mb-5 inline-flex items-center gap-2 rounded-lg text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span aria-hidden="true">&larr;</span>
        Back to Tasks
      </Link>

      {loading ? (
        <p
          className="rounded-xl border border-border bg-white p-6 text-sm text-muted"
          role="status"
        >
          Loading task...
        </p>
      ) : error ? (
        <p
          className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-danger"
          role="alert"
        >
          {error}
        </p>
      ) : task ? (
        <>
          <article className="rounded-xl border border-border bg-white p-5 shadow-sm sm:p-8">
            <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
              <div>
                <p className="mb-2 text-sm font-semibold text-primary">
                  Task Details
                </p>
                <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
                  {task.title}
                </h1>
              </div>
              <span
                className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                  statusClasses[task.status] ?? "bg-slate-100 text-slate-700"
                }`}
              >
                {statusLabels[task.status] ?? task.status ?? "To do"}
              </span>
            </header>

            <div className="grid gap-8 py-6">
              <section aria-labelledby="task-information-heading">
                <h2
                  id="task-information-heading"
                  className="mb-4 text-lg font-semibold text-primary"
                >
                  Task Information
                </h2>
                <dl className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <dt className="text-sm font-medium text-muted">Owner</dt>
                    <dd className="mt-1 text-sm font-semibold text-foreground">
                      {task.owner || "Unassigned"}
                    </dd>
                  </div>
                  {(task.category || task.taskCategory) && (
                    <div>
                      <dt className="text-sm font-medium text-muted">
                        Category
                      </dt>
                      <dd className="mt-1 text-sm font-semibold text-foreground">
                        {task.category ?? task.taskCategory}
                      </dd>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <dt className="text-sm font-medium text-muted">
                      Description
                    </dt>
                    <dd className="mt-1 whitespace-pre-wrap text-sm leading-6 text-foreground">
                      {task.description || "No description provided."}
                    </dd>
                  </div>
                </dl>
              </section>

              <section aria-labelledby="task-attachments-heading">
                <h2
                  id="task-attachments-heading"
                  className="mb-4 text-lg font-semibold text-primary"
                >
                  Attachments
                </h2>
                {task.attachments?.length ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {task.attachments.map((attachment, index) => {
                      const url = getAttachmentUrl(attachment);
                      const name = getAttachmentName(attachment, index);
                      const isImage = isImageAttachment(attachment, name, url);
                      const mimeType =
                        attachment.mimeType ?? attachment.contentType ?? "";
                      const size = formatFileSize(
                        attachment.size ??
                          attachment.sizeBytes ??
                          attachment.bytes
                      );

                      return isImage && url ? (
                        <a
                          key={attachment.publicId ?? attachment.public_id ?? url}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="group overflow-hidden rounded-xl border border-border bg-white transition-colors hover:border-blue-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        >
                          <img
                            src={url}
                            alt={`${name} for ${task.title}`}
                            loading="lazy"
                            className="h-52 w-full bg-slate-50 object-cover transition-transform group-hover:scale-[1.02]"
                          />
                          <span className="block truncate px-3 py-2 text-sm font-medium text-foreground">
                            {name}
                          </span>
                        </a>
                      ) : (
                        <div
                          key={
                            attachment.publicId ??
                            attachment.public_id ??
                            `${name}-${index}`
                          }
                          className="flex min-w-0 items-center justify-between gap-4 rounded-xl border border-border bg-slate-50 p-4"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {name}
                            </p>
                            <p className="mt-1 text-xs text-muted">
                              {[mimeType, size].filter(Boolean).join(" · ") ||
                                "File attachment"}
                            </p>
                          </div>
                          {url && (
                            <a
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="shrink-0 rounded-lg bg-blue-50 px-3 py-2 text-sm font-medium text-primary hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                            >
                              Open file
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-border bg-slate-50 px-4 py-5 text-sm text-muted">
                    No attachments have been added to this task yet.
                  </p>
                )}
              </section>
            </div>

            <div className="border-t border-border pt-5">
              <button
                type="button"
                onClick={() =>
                  navigate("/tasks", { state: { editTask: task } })
                }
                className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Edit Task
              </button>
            </div>
          </article>

          <section
            className="mt-6 rounded-xl border border-blue-100 bg-white p-5 shadow-sm sm:p-6"
            aria-labelledby="ai-task-analysis-heading"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue-50 text-primary">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-5 w-5"
                  >
                    <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
                    <path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" />
                  </svg>
                </span>
                <div>
                  <h2
                    id="ai-task-analysis-heading"
                    className="text-lg font-semibold text-foreground"
                  >
                    AI Task Analysis
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-muted">
                    Get intelligent insights and recommendations for this task.
                  </p>
                </div>
              </div>
            </div>

            <form
              id="task-analysis-form"
              className="mt-5"
              onSubmit={generateAnalysis}
            >
              <label
                htmlFor="task-analysis-prompt"
                className="mb-2 block text-sm font-semibold text-foreground"
              >
                Enter Your Prompt
              </label>
              <textarea
                id="task-analysis-prompt"
                value={analysisPrompt}
                onChange={(event) =>
                  setPromptState({ taskId, value: event.target.value })
                }
                placeholder="What would you like AI to analyse about this task?"
                rows={6}
                aria-invalid={Boolean(taskAnalysis.error && !analysisPrompt.trim())}
                aria-describedby={
                  taskAnalysis.error && !analysisPrompt.trim()
                    ? "task-analysis-prompt-error"
                    : undefined
                }
                className="w-full resize-y rounded-xl border border-border bg-blue-50/40 px-4 py-3 text-sm leading-6 text-foreground placeholder:text-muted focus:border-primary focus:outline-none focus:ring-4 focus:ring-blue-100"
              />
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={taskAnalysis.isLoading}
                  className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {taskAnalysis.isLoading ? "Generating..." : "Generate Analysis"}
                </button>
                {taskAnalysis.isLoading && (
                  <p className="text-sm text-muted" role="status">
                    Generating an analysis for this task...
                  </p>
                )}
              </div>
            </form>

            {taskAnalysis.error && (
              <p
                id={
                  !analysisPrompt.trim()
                    ? "task-analysis-prompt-error"
                    : undefined
                }
                className="mt-4 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-danger"
                role="alert"
              >
                {taskAnalysis.error}
              </p>
            )}
            {taskAnalysis.result && (
              <section
                className="mt-5 rounded-xl border border-blue-100 bg-blue-50/50 p-4 sm:p-5"
                aria-labelledby="task-analysis-result-heading"
                aria-live="polite"
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <h3
                    id="task-analysis-result-heading"
                    className="text-base font-semibold text-primary"
                  >
                    Analysis
                  </h3>
                  <button
                    type="submit"
                    form="task-analysis-form"
                    disabled={taskAnalysis.isLoading}
                    className="rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Regenerate Analysis
                  </button>
                </div>
                <div className="space-y-3 text-sm leading-7 text-foreground">
                  {taskAnalysis.result.split(/\n\s*\n/).map((paragraph, index) => (
                    <p key={`${index}-${paragraph}`}>{paragraph}</p>
                  ))}
                </div>
              </section>
            )}
          </section>
        </>
      ) : (
        <p className="rounded-xl border border-border bg-white p-6 text-sm text-muted">
          Task not found.
        </p>
      )}
    </main>
  );
};

export default TaskDetails;