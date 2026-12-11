import { Router } from "express";
import Map from "../models/wsUsermap.js";
import Task from "../models/Task.js";
import User from "../models/User.js";
import WorkSpace from "../models/Workspace.js";
import { getIO } from "../sockets/sockets.js";

const router = Router();

const findMembership = (workspaceId, userId) =>
    Map.findOne({ workspaceId, userId });

const emitWorkspaceEvent = (workspaceId, event, data) => {
    getIO().to(`workspace:${workspaceId}`).emit(event, data);
};

router.get("/", async (req, res) => {
    try {
        const memberships = await Map.find({ userId: req.user.userId }).populate(
            "workspaceId"
        );
        return res.json(
            memberships
                .filter(({ workspaceId }) => workspaceId)
                .map(({ workspaceId, role }) => ({
                    _id: workspaceId._id,
                    workspaceName: workspaceId.workspaceName,
                    createdAt: workspaceId.createdAt,
                    role,
                }))
        );
    } catch (error) {
        console.error("Unable to load workspaces:", error);
        return res.status(500).json({ message: "Unable to load workspaces." });
    }
});

router.post("/add", async (req, res) => {
    const name = req.body?.name ?? req.body?.content?.name;
    if (typeof name !== "string" || name.trim().length < 3) {
        return res
            .status(400)
            .json({ message: "Workspace name must be at least 3 characters." });
    }

    try {
        const workspace = await WorkSpace.create({
            workspaceName: name.trim(),
            userId: req.user.userId,
        });
        await Map.create({
            userId: req.user.userId,
            workspaceId: workspace._id,
            role: "admin",
        });
        return res.status(201).json({
            _id: workspace._id,
            workspaceName: workspace.workspaceName,
            role: "admin",
        });
    } catch (error) {
        console.error("Unable to create workspace:", error);
        return res.status(400).json({
            message: error.message || "Unable to create workspace.",
        });
    }
});

router.get("/:workspaceId/members", async (req, res) => {
    try {
        if (!(await findMembership(req.params.workspaceId, req.user.userId))) {
            return res.status(403).json({ message: "Workspace access denied." });
        }

        const memberships = await Map.find({
            workspaceId: req.params.workspaceId,
        }).populate("userId", "name email");
        return res.json(
            memberships
                .filter(({ userId }) => userId)
                .map(({ userId, role }) => ({
                    id: userId._id,
                    name: userId.name,
                    email: userId.email,
                    role,
                }))
        );
    } catch (error) {
        console.error("Unable to load workspace members:", error);
        return res.status(400).json({ message: "Unable to load workspace members." });
    }
});

router.post("/addUser/:workspaceId", async (req, res) => {
    const email = req.body?.email ?? req.body?.content?.email;
    if (typeof email !== "string" || !email.trim()) {
        return res.status(400).json({ message: "Enter the member's email." });
    }

    try {
        const adminMembership = await findMembership(
            req.params.workspaceId,
            req.user.userId
        );
        if (!adminMembership || adminMembership.role !== "admin") {
            return res
                .status(403)
                .json({ message: "Only workspace admins can add members." });
        }

        const user = await User.findOne({ email: email.trim().toLowerCase() });
        if (!user) {
            return res.status(404).json({ message: "No account found for that email." });
        }

        const existingMembership = await findMembership(
            req.params.workspaceId,
            user._id
        );
        if (existingMembership) {
            return res.status(409).json({ message: "That user is already a member." });
        }

        await Map.create({
            userId: user._id,
            workspaceId: req.params.workspaceId,
            role: "member",
        });
        const member = {
            id: user._id,
            name: user.name,
            email: user.email,
            role: "member",
        };
        emitWorkspaceEvent(req.params.workspaceId, "workspace:member-added", member);
        return res.status(201).json(member);
    } catch (error) {
        console.error("Unable to add workspace member:", error);
        return res.status(400).json({ message: "Unable to add workspace member." });
    }
});

router.get("/:workspaceId/tasks", async (req, res) => {
    try {
        if (!(await findMembership(req.params.workspaceId, req.user.userId))) {
            return res.status(403).json({ message: "Workspace access denied." });
        }

        const tasks = await Task.find({ workspaceId: req.params.workspaceId }).sort({
            _id: -1,
        });
        return res.json(tasks);
    } catch (error) {
        console.error("Unable to load workspace tasks:", error);
        return res.status(400).json({ message: "Unable to load workspace tasks." });
    }
});

router.post("/:workspaceId/tasks", async (req, res) => {
    const { title, description = "", status = "todo", owner } = req.body ?? {};
    if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({ message: "Enter a task title." });
    }

    try {
        if (!(await findMembership(req.params.workspaceId, req.user.userId))) {
            return res.status(403).json({ message: "Workspace access denied." });
        }

        const task = await Task.create({
            title: title.trim(),
            description,
            status,
            owner,
            userId: req.user.userId,
            workspaceId: req.params.workspaceId,
        });
        emitWorkspaceEvent(req.params.workspaceId, "workspace:task-changed", {
            action: "created",
            taskId: task._id.toString(),
        });
        return res.status(201).json(task);
    } catch (error) {
        console.error("Unable to create workspace task:", error);
        return res.status(400).json({
            message: error.message || "Unable to create workspace task.",
        });
    }
});

export default router;