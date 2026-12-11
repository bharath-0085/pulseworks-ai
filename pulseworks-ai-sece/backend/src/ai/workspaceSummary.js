import { generateGeminiText } from "./geminiService.js";

const getStatus = (task) => String(task.status ?? "").trim().toLowerCase();
const isToDo = (task) => ["todo", "to do"].includes(getStatus(task));
const isInProgress = (task) =>
    ["in-progress", "in progress", "inprogress"].includes(getStatus(task));
const isCompleted = (task) => ["done", "completed"].includes(getStatus(task));

const getCounts = (tasks) => ({
    totalTasks: tasks.length,
    toDo: tasks.filter(isToDo).length,
    inProgress: tasks.filter(isInProgress).length,
    completed: tasks.filter(isCompleted).length,
});

const getDueDate = (task) => {
    const value = task.dueDate ?? task.due_date ?? task.deadline;
    if (!value) return null;

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

const getTaskIdentity = (task) => String(task._id ?? task.id ?? "");

const buildPriorities = (tasks) => {
    const now = Date.now();
    const dayInMs = 24 * 60 * 60 * 1000;

    return tasks
        .filter((task) => !isCompleted(task))
        .map((task) => {
            const priority = String(task.priority ?? "").trim().toLowerCase();
            const dueDate = getDueDate(task);
            const daysUntilDue = dueDate
                ? Math.ceil((dueDate.getTime() - now) / dayInMs)
                : null;
            const updatedAt = task.updatedAt ? new Date(task.updatedAt).getTime() : null;
            const daysSinceUpdate =
                updatedAt && !Number.isNaN(updatedAt)
                    ? Math.floor((now - updatedAt) / dayInMs)
                    : null;

            if (daysUntilDue !== null && daysUntilDue < 0) {
                return {
                    taskId: getTaskIdentity(task),
                    title: task.title,
                    label: "High Priority",
                    reason: "Its recorded due date has passed.",
                    rank: 3,
                    overdue: true,
                };
            }

            if (["high", "urgent", "critical", "p1"].includes(priority)) {
                return {
                    taskId: getTaskIdentity(task),
                    title: task.title,
                    label: "High Priority",
                    reason: `Its recorded priority is ${task.priority}.`,
                    rank: 3,
                    overdue: false,
                };
            }

            if (daysUntilDue !== null && daysUntilDue <= 3) {
                return {
                    taskId: getTaskIdentity(task),
                    title: task.title,
                    label: "Medium Priority",
                    reason: "Its recorded due date is within three days.",
                    rank: 2,
                    overdue: false,
                };
            }

            if (["medium", "normal", "p2"].includes(priority)) {
                return {
                    taskId: getTaskIdentity(task),
                    title: task.title,
                    label: "Medium Priority",
                    reason: `Its recorded priority is ${task.priority}.`,
                    rank: 2,
                    overdue: false,
                };
            }

            if (isInProgress(task)) {
                const hasBeenStale = daysSinceUpdate !== null && daysSinceUpdate >= 7;
                return {
                    taskId: getTaskIdentity(task),
                    title: task.title,
                    label: hasBeenStale ? "High Priority" : "Medium Priority",
                    reason: hasBeenStale
                        ? `It has been in progress without an update for ${daysSinceUpdate} days.`
                        : "It is currently marked In Progress and may need a next step.",
                    rank: hasBeenStale ? 3 : 2,
                    overdue: false,
                };
            }

            return {
                taskId: getTaskIdentity(task),
                title: task.title,
                label: "Low Priority",
                reason: isToDo(task)
                    ? "It is still marked To Do."
                    : `Its current status is ${task.status || "not set"}.`,
                rank: 1,
                overdue: false,
            };
        })
        .sort((left, right) => right.rank - left.rank || left.title.localeCompare(right.title))
        .slice(0, 5);
};

const formatTaskNames = (tasks) =>
    tasks
        .slice(0, 3)
        .map((task) => `"${task.title}"`)
        .join(", ");

const buildRecommendations = (tasks, priorities, counts) => {
    if (tasks.length === 0) return [];

    const recommendations = [];
    const overdue = priorities.filter((item) => item.overdue);
    const highPriority = priorities.filter((item) => item.label === "High Priority");
    const inProgressTasks = tasks.filter(isInProgress);
    const toDoTasks = tasks.filter(isToDo);
    const completedTasks = tasks.filter(isCompleted);

    if (overdue.length > 0) {
        recommendations.push(
            `Review the past-due work: ${formatTaskNames(overdue)}. Update its deadline or complete it.`
        );
    }
    if (highPriority.length > 0 && recommendations.length < 3) {
        recommendations.push(
            `Focus first on ${formatTaskNames(highPriority)} based on their recorded priority, due date, or time in progress.`
        );
    }
    if (inProgressTasks.length > 0 && recommendations.length < 3) {
        recommendations.push(
            `Review the next steps for ${formatTaskNames(inProgressTasks)}; ${counts.inProgress} task(s) are currently In Progress.`
        );
    }
    if (toDoTasks.length > 0 && recommendations.length < 3) {
        recommendations.push(
            `Plan a start for ${formatTaskNames(toDoTasks)}; ${counts.toDo} task(s) remain To Do.`
        );
    }
    if (recommendations.length < 2 && completedTasks.length > 0) {
        recommendations.push(
            `Review completed work such as ${formatTaskNames(completedTasks)} for any follow-up actions.`
        );
    }
    if (recommendations.length < 2 && priorities.length > 0) {
        recommendations.push(
            `Choose the next action for ${formatTaskNames(priorities)} and update its status as work progresses.`
        );
    }

    return recommendations.slice(0, 3);
};

const buildMockSummary = (tasks, counts) => {
    const priorities = buildPriorities(tasks);
    const summary =
        tasks.length === 0
            ? "There are no tasks in this workspace yet."
            : `This workspace has ${counts.totalTasks} task(s): ${counts.toDo} To Do, ${counts.inProgress} In Progress, and ${counts.completed} Completed.`;

    return {
        ...counts,
        overview: summary,
        priorities: priorities.map(({ taskId, title, label, reason }) => ({
            taskId,
            title,
            label,
            reason,
        })),
        recommendations: buildRecommendations(tasks, priorities, counts),
    };
};

const parseGeminiSummary = (text, tasks) => {
    const jsonText = text
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();

    let result;
    try {
        result = JSON.parse(jsonText);
    } catch {
        throw new Error("Gemini returned an invalid summary format.");
    }

    if (
        !result ||
        typeof result.overview !== "string" ||
        !Array.isArray(result.priorities) ||
        !Array.isArray(result.recommendations)
    ) {
        throw new Error("Gemini returned an incomplete summary.");
    }

    const tasksById = new Map(tasks.map((task) => [getTaskIdentity(task), task]));
    const priorities = result.priorities.map((item) => {
        const task = tasksById.get(String(item?.taskId ?? ""));
        const label = item?.label;
        if (
            !task ||
            isCompleted(task) ||
            !["High Priority", "Medium Priority", "Low Priority"].includes(label) ||
            typeof item.reason !== "string" ||
            !item.reason.trim()
        ) {
            throw new Error("Gemini returned an invalid priority item.");
        }

        return {
            taskId: getTaskIdentity(task),
            title: task.title,
            label,
            reason: item.reason.trim(),
        };
    });

    const recommendations = result.recommendations
        .filter((item) => typeof item === "string" && item.trim())
        .map((item) => item.trim());
    if (recommendations.length < 2 || recommendations.length > 3) {
        throw new Error("Gemini must return two or three recommendations.");
    }

    return {
        overview: result.overview.trim(),
        priorities: priorities.slice(0, 5),
        recommendations,
    };
};

const buildGeminiSummary = async (tasks, counts) => {
    const prompt = [
        "Create a concise workspace task summary using only the supplied JSON task records.",
        "Return JSON only with this shape:",
        '{"overview":"short summary","priorities":[{"taskId":"exact task id","label":"High Priority|Medium Priority|Low Priority","reason":"short evidence-based reason"}],"recommendations":["action based on these tasks","another action"]}.',
        "Use only task IDs and details present in the records. Do not invent tasks, priorities, or due dates.",
        "Return two or three recommendations and at most five priority items.",
        "Tasks:",
        JSON.stringify(
            tasks.map((task) => ({
                taskId: getTaskIdentity(task),
                title: task.title,
                description: task.description,
                status: task.status,
                priority: task.priority,
                dueDate: task.dueDate ?? task.due_date ?? task.deadline,
                updatedAt: task.updatedAt,
            }))
        ),
    ].join("\n");

    const generatedText = await generateGeminiText(prompt);
    return {
        ...counts,
        ...parseGeminiSummary(generatedText, tasks),
    };
};

export const generateWorkspaceSummary = async (tasks, mode) => {
    const counts = getCounts(tasks);

    if (mode === "mock") {
        return buildMockSummary(tasks, counts);
    }

    if (mode === "gemini") {
        if (tasks.length === 0) {
            return {
                ...counts,
                overview: "There are no tasks in this workspace yet.",
                priorities: [],
                recommendations: [],
            };
        }

        return buildGeminiSummary(tasks, counts);
    }

    throw new Error('AI_MODE must be either "mock" or "gemini".');
};
