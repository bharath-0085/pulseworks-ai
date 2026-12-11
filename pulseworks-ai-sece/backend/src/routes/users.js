import { Router } from "express";
import mongoose from "mongoose";
import Workspace from "../models/Workspace.js";
import WorkspaceMember, { isWorkspaceMember } from "../models/wsUsermap.js";
import User from "../models/User.js";
import Task from "../models/Task.js";

const router = Router();
export const workspaceRouter = Router();

let users = [
  {
    id: 1,
    username: "Bharath",
    email: "bharath21@gmail.com",
    phonenumber: "9876543215",
  },
  {
    id: 2,
    username: "kumar",
    email: "kumar10@gmail.com",
    phonenumber: "7894561236",
  },
];

let nextId = 3;

router.get("/", (req, res) => {
  res.json(users);
});

router.get("/:id", (req, res) => {
  const user = users.find((item) => item.id === Number(req.params.id));

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  return res.json(user);
});

router.post("/", (req, res) => {
  const { username, email, phonenumber } = req.body;

  if (!username || !email || !phonenumber) {
    return res.status(400).json({
      message: "Username, email, and phone number are required",
    });
  }

  users = [
    ...users,
    {
      id: nextId++,
      username,
      email,
      phonenumber,
    },
  ];

  return res.status(201).json(users);
});

router.delete("/:id", (req, res) => {
  const id = Number(req.params.id);
  const user = users.find((item) => item.id === id);

  if (!user) {
    return res.status(404).json({ message: "User not found" });
  }

  users = users.filter((item) => item.id !== id);

  return res.json({
    message: "User deleted successfully",
    users,
  });
});

router.put("/:id", (req, res) => {
  const id = Number(req.params.id);
  const existingUser = users.find((item) => item.id === id);

  if (!existingUser) {
    return res.status(404).json({ message: "User not found" });
  }

  const updatedUser = {
    ...existingUser,
    username: req.body.username || existingUser.username,
    email: req.body.email || existingUser.email,
    phonenumber: req.body.phonenumber || existingUser.phonenumber,
  };

  users = users.map((item) => (item.id === id ? updatedUser : item));

  return res.json({
    message: "User updated successfully",
    Updateduser: updatedUser,
  });
});

workspaceRouter.get("/", async (req, res) => {
  try {
    const memberships = await WorkspaceMember.find({ userId: req.user.userId })
      .select("workspaceId role")
      .lean();
    const workspaceIds = memberships.map((membership) => membership.workspaceId);
    const workspaces = await Workspace.find({
      $or: [{ userId: req.user.userId }, { _id: { $in: workspaceIds } }],
    }).sort({ createdAt: -1 }).lean();
    const roleByWorkspace = new Map(
      memberships.map((membership) => [membership.workspaceId.toString(), membership.role])
    );

    return res.json(workspaces.map((workspace) => ({
      ...workspace,
      role: workspace.userId.toString() === req.user.userId
        ? "admin"
        : roleByWorkspace.get(workspace._id.toString()) ?? "member",
    })));
  } catch (error) {
    console.error("Unable to load workspaces:", error);
    return res.status(500).json({ message: "Unable to load workspaces." });
  }
});

workspaceRouter.post("/", async (req, res) => {
  const workspaceName = typeof req.body?.workspaceName === "string"
    ? req.body.workspaceName.trim()
    : "";
  if (!workspaceName || workspaceName.length < 3 || workspaceName.length > 120) {
    return res.status(400).json({
      message: "Workspace name must be between 3 and 120 characters.",
    });
  }

  try {
    const workspace = await Workspace.create({
      workspaceName,
      userId: req.user.userId,
    });
    await WorkspaceMember.create({
      workspaceId: workspace._id,
      userId: req.user.userId,
      role: "admin",
    });
    return res.status(201).json({ ...workspace.toObject(), role: "admin" });
  } catch (error) {
    console.error("Unable to create workspace:", error);
    return res.status(500).json({ message: "Unable to create workspace." });
  }
});

workspaceRouter.get("/:workspaceId", async (req, res) => {
  const { workspaceId } = req.params;
  if (!mongoose.isValidObjectId(workspaceId)) {
    return res.status(400).json({ message: "Invalid workspace ID." });
  }

  try {
    const workspace = await Workspace.findById(workspaceId).lean();
    if (!workspace || !(await isWorkspaceMember(workspaceId, req.user.userId))) {
      return res.status(404).json({ message: "Workspace not found." });
    }

    const memberships = await WorkspaceMember.find({ workspaceId })
      .select("userId role")
      .lean();
    const memberById = new Map(
      memberships.map((membership) => [
        membership.userId.toString(),
        membership.role,
      ])
    );
    if (!memberById.has(workspace.userId.toString())) {
      memberById.set(workspace.userId.toString(), "admin");
    }
    const users = await User.find({ _id: { $in: [...memberById.keys()] } })
      .select("name email")
      .lean();

    return res.json({
      ...workspace,
      members: users.map((user) => ({
        ...user,
        role: memberById.get(user._id.toString()) ?? "member",
      })),
    });
  } catch (error) {
    console.error("Unable to load workspace:", error);
    return res.status(500).json({ message: "Unable to load workspace." });
  }
});

workspaceRouter.post("/:workspaceId/members", async (req, res) => {
  const { workspaceId } = req.params;
  const email = typeof req.body?.email === "string"
    ? req.body.email.trim().toLowerCase()
    : "";
  if (!mongoose.isValidObjectId(workspaceId) || !email) {
    return res.status(400).json({ message: "A valid workspace and member email are required." });
  }

  try {
    const workspace = await Workspace.findById(workspaceId);
    if (!workspace || !(await isWorkspaceMember(workspaceId, req.user.userId))) {
      return res.status(404).json({ message: "Workspace not found." });
    }

    const currentMembership = await WorkspaceMember.findOne({
      workspaceId,
      userId: req.user.userId,
    });
    const isOwner = workspace.userId.toString() === req.user.userId;
    if (!isOwner && currentMembership?.role !== "admin") {
      return res.status(403).json({ message: "Only workspace admins can add members." });
    }

    const user = await User.findOne({ email }).select("name email");
    if (!user) {
      return res.status(404).json({ message: "No account exists for that email." });
    }

    await WorkspaceMember.updateOne(
      { workspaceId, userId: user._id },
      { $setOnInsert: { role: "member" } },
      { upsert: true }
    );
    const membership = await WorkspaceMember.findOne({ workspaceId, userId: user._id });
    return res.status(201).json({
      ...user.toObject(),
      role: membership?.role ?? "member",
    });
  } catch (error) {
    console.error("Unable to add workspace member:", error);
    return res.status(500).json({ message: "Unable to add workspace member." });
  }
});

workspaceRouter.get("/:workspaceId/tasks", async (req, res) => {
  const { workspaceId } = req.params;
  if (!mongoose.isValidObjectId(workspaceId)) {
    return res.status(400).json({ message: "Invalid workspace ID." });
  }

  try {
    if (!(await isWorkspaceMember(workspaceId, req.user.userId))) {
      return res.status(404).json({ message: "Workspace not found." });
    }

    const tasks = await Task.find({ workspaceId }).sort({ createdAt: -1 });
    return res.json(tasks);
  } catch (error) {
    console.error("Unable to load workspace tasks:", error);
    return res.status(500).json({ message: "Unable to load workspace tasks." });
  }
});

export default router;