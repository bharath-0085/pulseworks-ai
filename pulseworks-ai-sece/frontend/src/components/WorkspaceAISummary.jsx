import { useState } from "react";
import api from "../api";

const countCards = [
  ["totalTasks", "Total Tasks"],
  ["toDo", "To Do"],
  ["inProgress", "In Progress"],
  ["completed", "Completed"],
];

const priorityClasses = {
  "High Priority": "bg-red-50 text-red-700",
  "Medium Priority": "bg-amber-50 text-amber-700",
  "Low Priority": "bg-purple-50 text-primary",
};

const WorkspaceAISummary = () => {
  const [result, setResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const generateSummary = async () => {
    setIsLoading(true);
    setError("");

    try {
      const { data } = await api.post("/api/ai/summary");
      setResult(data);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ??
          "Unable to generate the workspace summary. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section
      className="mb-6 rounded-xl border border-border bg-white p-5 shadow-sm"
      aria-labelledby="workspace-ai-summary-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="workspace-ai-summary-title"
            className="text-lg font-semibold text-foreground"
          >
            Workspace AI Summary
          </h2>
          <p className="mt-1 text-sm text-muted">
            Get task-based priorities and recommendations.
          </p>
        </div>
        <button
          type="button"
          onClick={generateSummary}
          disabled={isLoading}
          className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? "Generating..." : "Generate AI Summary"}
        </button>
      </div>

      {error && (
        <p
          className="mt-4 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-danger"
          role="alert"
        >
          {error}
        </p>
      )}

      {result?.summary && (
        <div className="mt-5 border-t border-border pt-5" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-foreground">Summary</h3>
            {result.mode === "mock" && (
              <span className="rounded-full bg-purple-50 px-2.5 py-1 text-xs font-medium text-primary">
                Simulated AI
              </span>
            )}
          </div>
          <p className="mt-2 text-sm leading-6 text-muted">
            {result.summary.overview}
          </p>

          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {countCards.map(([key, label]) => (
              <div
                key={key}
                className="rounded-lg border border-border bg-slate-50 p-3"
              >
                <dt className="text-xs font-medium text-muted">{label}</dt>
                <dd className="mt-1 text-xl font-semibold text-foreground">
                  {result.summary[key]}
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <section aria-labelledby="workspace-priorities-title">
              <h4
                id="workspace-priorities-title"
                className="font-semibold text-foreground"
              >
                Priorities
              </h4>
              {result.summary.priorities.length > 0 ? (
                <ul className="mt-2 space-y-2">
                  {result.summary.priorities.map((priority, index) => (
                    <li
                      key={priority.taskId ?? `${priority.title}-${index}`}
                      className="rounded-lg border border-border p-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">
                          {priority.title}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            priorityClasses[priority.label] ??
                            "bg-purple-50 text-primary"
                          }`}
                        >
                          {priority.label}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-muted">{priority.reason}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted">
                  No tasks currently need attention.
                </p>
              )}
            </section>

            <section aria-labelledby="workspace-recommendations-title">
              <h4
                id="workspace-recommendations-title"
                className="font-semibold text-foreground"
              >
                Recommendations
              </h4>
              {result.summary.recommendations.length > 0 ? (
                <ul className="mt-2 list-inside list-disc space-y-2 text-sm leading-6 text-muted">
                  {result.summary.recommendations.map((recommendation, index) => (
                    <li key={`${index}-${recommendation}`}>{recommendation}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted">
                  Add tasks to receive workspace recommendations.
                </p>
              )}
            </section>
          </div>
        </div>
      )}
    </section>
  );
};

export default WorkspaceAISummary;
