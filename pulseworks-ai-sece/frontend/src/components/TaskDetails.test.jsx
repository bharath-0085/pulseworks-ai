// Runtime validation coverage for task details and the existing task summary.
// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import api from "../api";
import Tasks from "./Tasks";
import TaskDetails from "./TaskDetails";
import aiRouter from "../../../backend/src/routes/ai.js";
import { analyzeContent } from "../../../backend/src/ai/geminiService.js";
import TaskModel from "../../../backend/src/models/Task.js";

vi.mock("../api", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));
vi.mock("../../../backend/src/ai/geminiService.js", () => ({
  analyzeContent: vi.fn(),
}));
vi.mock("../../../backend/src/ai/workspaceSummary.js", () => ({
  generateWorkspaceSummary: vi.fn(),
}));
vi.mock("../../../backend/src/models/Task.js", () => ({
  default: {
    findOne: vi.fn(),
    find: vi.fn(),
  },
}));

const firstTask = {
  _id: "task-101",
  title: "Prepare release notes",
  description: "Summarize the shipped improvements.",
  owner: "Alex",
  status: "in-progress",
  category: "Release",
  attachments: [
    {
      originalName: "release-preview.png",
      secureUrl: "https://files.example.test/release-preview.png",
      format: "png",
    },
    {
      originalName: "release-notes.pdf",
      secureUrl: "https://files.example.test/release-notes.pdf",
      mimeType: "application/pdf",
      size: 2048,
    },
  ],
};

const secondTask = {
  _id: "task-202",
  title: "Review onboarding",
  description: "Check the new user onboarding flow.",
  owner: "Sam",
  status: "todo",
  attachments: [],
};

const renderRoutes = (initialPath = "/tasks") =>
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/tasks/:taskId" element={<TaskDetails />} />
      </Routes>
    </MemoryRouter>
  );

const configureTaskApi = (tasks) => {
  api.get.mockImplementation(async (path) => {
    if (path === "/api/tasks") return { data: tasks };
    const task = tasks.find((item) => path === `/api/tasks/${item._id}`);
    if (task) return { data: task };
    throw new Error(`Unexpected task request: ${path}`);
  });
};

const taskAnalysisHandler = aiRouter.stack.find(
  (layer) => layer.route?.path === "/analyse/:taskId"
).route.stack[0].handle;

const createResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  TaskModel.findOne.mockReset();
  TaskModel.find.mockReset();
  analyzeContent.mockReset();
});

afterEach(() => cleanup());

describe("task details flow", () => {
  it("orders View before Edit and Delete and opens the selected task by ID", async () => {
    configureTaskApi([firstTask, secondTask]);
    renderRoutes();

    const taskCard = (await screen.findAllByRole("article"))[1];
    const view = within(taskCard).getByRole("link", { name: "View" });
    const edit = within(taskCard).getByRole("button", { name: "Edit" });
    const deleteButton = within(taskCard).getByRole("button", {
      name: "Delete",
    });

    expect(view.getAttribute("href")).toBe(`/tasks/${secondTask._id}`);
    expect(
      view.compareDocumentPosition(edit) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      edit.compareDocumentPosition(deleteButton) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    fireEvent.click(view);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: secondTask.title,
      })
    ).toBeTruthy();
    expect(api.get).toHaveBeenCalledWith(`/api/tasks/${secondTask._id}`);
  });

  it("renders task metadata and image and file attachments", async () => {
    configureTaskApi([firstTask]);
    renderRoutes(`/tasks/${firstTask._id}`);

    expect(
      await screen.findByRole("heading", { name: firstTask.title })
    ).toBeTruthy();
    expect(screen.getByText("Alex")).toBeTruthy();
    expect(screen.getByText("Release")).toBeTruthy();
    expect(
      screen.getByAltText(`release-preview.png for ${firstTask.title}`)
    ).toBeTruthy();
    expect(screen.getByText("release-notes.pdf")).toBeTruthy();
    expect(screen.getByText("application/pdf · 2.0 KB")).toBeTruthy();
  });

  it("returns to the task list and opens the existing edit form", async () => {
    configureTaskApi([firstTask]);
    renderRoutes(`/tasks/${firstTask._id}`);

    fireEvent.click(await screen.findByRole("link", { name: "Back to Tasks" }));
    fireEvent.click(await screen.findByRole("link", { name: "View" }));
    fireEvent.click(await screen.findByRole("button", { name: "Edit Task" }));

    expect(await screen.findByText("Edit task")).toBeTruthy();
    expect(screen.getByLabelText("Title").value).toBe(firstTask.title);
    expect(screen.getByLabelText("Owner").value).toBe(firstTask.owner);
  });

  it("requests and displays task-specific AI analysis with regeneration", async () => {
    configureTaskApi([firstTask]);
    api.post.mockResolvedValue({
      data: {
        result:
          "Analysis: Release notes are ready for review.\n\nRecommendations: Confirm the final feature list.",
      },
    });
    renderRoutes(`/tasks/${firstTask._id}`);

    fireEvent.change(await screen.findByLabelText("Enter Your Prompt"), {
      target: { value: "Focus on release risks and missing details." },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Generate Analysis" })
    );

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        `/api/ai/analyse/${firstTask._id}`,
        { prompt: "Focus on release risks and missing details." }
      );
    });
    expect(
      await screen.findByText(/Recommendations: Confirm the final feature list/)
    ).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Analysis" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Regenerate Analysis" })
    ).toBeTruthy();
  });

  it("requires a non-empty custom prompt before calling the analysis API", async () => {
    configureTaskApi([firstTask]);
    renderRoutes(`/tasks/${firstTask._id}`);

    fireEvent.click(
      await screen.findByRole("button", { name: "Generate Analysis" })
    );

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Enter a prompt for the task analysis."
    );
    expect(api.post).not.toHaveBeenCalled();
  });
});

describe("workspace AI summary", () => {
  it("continues using the existing summary endpoint", async () => {
    configureTaskApi([]);
    api.post.mockResolvedValue({
      data: {
        mode: "gemini",
        summary: {
          overview: "The workspace is ready for new tasks.",
          totalTasks: 0,
          toDo: 0,
          inProgress: 0,
          completed: 0,
          priorities: [],
          recommendations: [],
        },
      },
    });
    renderRoutes();

    fireEvent.click(
      await screen.findByRole("button", { name: "Generate AI Summary" })
    );

    expect(api.post).toHaveBeenCalledWith("/api/ai/summary");
    expect(
      await screen.findByText("The workspace is ready for new tasks.")
    ).toBeTruthy();
  });
});

describe("authenticated task analysis route", () => {
  it("sends the custom prompt and only the authenticated user's selected task to Gemini", async () => {
    TaskModel.findOne.mockResolvedValue(firstTask);
    analyzeContent.mockResolvedValue("Generated task analysis.");
    const response = createResponse();

    await taskAnalysisHandler(
      {
        body: { prompt: "  Identify release blockers.  " },
        params: { taskId: firstTask._id },
        user: { userId: "owner-1" },
      },
      response
    );

    expect(TaskModel.findOne).toHaveBeenCalledWith({
      _id: firstTask._id,
      userId: "owner-1",
    });
    expect(analyzeContent).toHaveBeenCalledTimes(1);
    const geminiContent = analyzeContent.mock.calls[0][0];
    expect(geminiContent).toContain("Identify release blockers.");
    expect(geminiContent).toContain(firstTask.title);
    expect(geminiContent).toContain(firstTask.description);
    expect(geminiContent).toContain(firstTask.status);
    expect(geminiContent).toContain(firstTask.owner);
    expect(response.body.result).toBe("Generated task analysis.");
  });

  it("rejects a blank prompt without looking up a task or calling Gemini", async () => {
    const response = createResponse();

    await taskAnalysisHandler(
      {
        body: { prompt: "  " },
        params: { taskId: firstTask._id },
        user: { userId: "owner-1" },
      },
      response
    );

    expect(response.statusCode).toBe(400);
    expect(TaskModel.findOne).not.toHaveBeenCalled();
    expect(analyzeContent).not.toHaveBeenCalled();
  });
});
