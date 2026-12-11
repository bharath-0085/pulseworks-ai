import { Router } from "express";
import multer from "multer";
import Task from "../models/Task.js";
import { deleteImage, uploadImage } from "../utils/cloudinary.js";
import { isWorkspaceMember } from "../models/wsUsermap.js";
import mongoose from "mongoose";

const router = Router();
const maxImageSize = 5 * 1024 * 1024;
const allowedImageTypes = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
]);

const imageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxImageSize, files: 5 },
    fileFilter: (_req, file, callback) => {
        if (!allowedImageTypes.has(file.mimetype)) {
            callback(new Error("Only JPEG, JPG, PNG, and WebP images are allowed."));
            return;
        }

        callback(null, true);
    },
});

const parseTaskImages = (req, res, next) => {
    imageUpload.array("images", 5)(req, res, (error) => {
        if (error) {
            const message =
                error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE"
                    ? "Each image must be 5 MB or smaller."
                    : error.message || "Unable to process image attachments.";

            return res.status(400).json({ message });
        }

        return next();
    });
};

const hasValidImageSignature = (file) => {
    const { buffer, mimetype } = file;

    if (mimetype === "image/jpeg") {
        return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (mimetype === "image/jpg") {
        return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (mimetype === "image/png") {
        return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    }
    if (mimetype === "image/webp") {
        return (
            buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
            buffer.subarray(8, 12).toString("ascii") === "WEBP"
        );
    }

    return false;
};

const validateTaskImages = (files) =>
    files.some((file) => !hasValidImageSignature(file))
        ? "One or more files are not valid JPEG, JPG, PNG, or WebP images."
        : null;

const getSafeUploadError = (error) => {
    let message = error instanceof Error ? error.message : "Unknown Cloudinary error.";

    [process.env.CLOUDINARY_API_KEY, process.env.CLOUDINARY_API_SECRET]
        .filter(Boolean)
        .forEach((credential) => {
            message = message.split(credential).join("[redacted]");
        });

    return message;
};

const removeUploadedImages = async (attachments) => {
    const results = await Promise.allSettled(
        attachments.map((attachment) => deleteImage(attachment.publicId))
    );

    results.forEach((result) => {
        if (result.status === "rejected") {
            console.error(
                "Unable to clean up a Cloudinary image:",
                getSafeUploadError(result.reason)
            );
        }
    });
};

const uploadTaskImages = async (files) => {
    const attachments = [];

    try {
        for (const file of files) {
            attachments.push(await uploadImage(file.buffer));
        }
        return attachments;
    } catch (error) {
        await removeUploadedImages(attachments);
        throw error;
    }
};

const respondToUploadError = (res, error) => {
    const details = getSafeUploadError(error);
    console.error("Unable to upload task images:", details);

    return res.status(502).json({
        message:
            process.env.NODE_ENV === "production"
                ? "Unable to upload image attachment."
                : `Cloudinary upload failed: ${details}`,
    });
};

const canAccessTask = async (task, userId) => {
    if (task.userId.toString() === userId.toString()) return true;
    return Boolean(
        task.workspaceId && await isWorkspaceMember(task.workspaceId, userId)
    );
};

const notifyWorkspace = (req, task, action) => {
    if (!task?.workspaceId) return;
    req.app.get("io")?.to(`workspace:${task.workspaceId}`).emit(
        "workspace:task-changed",
        { action, taskId: task._id.toString() }
    );
};

router.get("/", async (req, res) => {
    const { workspaceId } = req.query;
    try {
        if (workspaceId) {
            if (!mongoose.isValidObjectId(workspaceId)) {
                return res.status(400).json({ message: "Invalid workspace ID." });
            }
            if (!(await isWorkspaceMember(workspaceId, req.user.userId))) {
                return res.status(404).json({ message: "Workspace not found." });
            }
            return res.json(await Task.find({ workspaceId }).sort({ createdAt: -1 }));
        }

        return res.json(await Task.find({ userId: req.user.userId, workspaceId: null }));
    } catch (error) {
        console.error("Unable to load tasks:", error);
        return res.status(500).json({ message: "Unable to load tasks." });
    }
});

router.get("/:id", async (req, res) => {
    try {
        const task = await Task.findById(req.params.id);
        if (!task || !(await canAccessTask(task, req.user.userId))) {
            return res.status(404).json({ message: "Task not found." });
        }
        return res.json(task);
    } catch (error) {
        console.error("Unable to load task:", error);
        return res.status(400).json({ message: "Unable to load task." });
    }
});

router.post("/", parseTaskImages, async (req, res) => {
    const {
        title,
        description = "",
        status = "todo",
        owner,
        workspaceId,
    } = req.body ?? {};
    const files = req.files ?? [];
    const validationError = validateTaskImages(files);

    if (validationError) {
        return res.status(400).json({ message: validationError });
    }
    if (workspaceId) {
        if (!mongoose.isValidObjectId(workspaceId)) {
            return res.status(400).json({ message: "Invalid workspace ID." });
        }
        if (!(await isWorkspaceMember(workspaceId, req.user.userId))) {
            return res.status(403).json({ message: "You are not a member of this workspace." });
        }
    }

    let attachments;
    try {
        attachments = await uploadTaskImages(files);
    } catch (error) {
        return respondToUploadError(res, error);
    }

    try {
        const task = await Task.create({
            title,
            description,
            status,
            owner,
            userId: req.user.userId,
            workspaceId: workspaceId || null,
            attachments,
        });
        notifyWorkspace(req, task, "created");
        return res.status(201).json(task);
    } catch (error) {
        if (attachments.length > 0) {
            await removeUploadedImages(attachments);
        }
        return res.status(400).json({
            message: error.message || "Unable to create task.",
        });
    }
});

router.delete("/:id", async (req, res) => {
    try {
        const task = await Task.findById(req.params.id);
        if (!task || !(await canAccessTask(task, req.user.userId))) {
            return res.status(404).json({ message: "Task not found." });
        }
        await task.deleteOne();
        notifyWorkspace(req, task, "deleted");
        return res.json({
            message: "Task deleted successfully.",
            id: task._id.toString(),
        });
    } catch (error) {
        console.error("Unable to delete task:", error);
        return res.status(400).json({ message: "Unable to delete task." });
    }
});

router.put("/:id", parseTaskImages, async (req, res) => {
    const { title, description, status, owner } = req.body ?? {};
    const files = req.files ?? [];
    const updates = {};

    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (status !== undefined) updates.status = status;
    if (owner !== undefined) updates.owner = owner;

    const validationError = validateTaskImages(files);
    if (validationError) {
        return res.status(400).json({ message: validationError });
    }

    let uploadedAttachments = [];
    try {
        const existingTask = await Task.findOne({
            _id: req.params.id,
        });

        if (!existingTask || !(await canAccessTask(existingTask, req.user.userId))) {
            return res.status(404).json({ message: "Task not found." });
        }

        try {
            uploadedAttachments = await uploadTaskImages(files);
        } catch (error) {
            return respondToUploadError(res, error);
        }

        const update = {};
        if (uploadedAttachments.length > 0) {
            update.$set = { ...updates, attachments: uploadedAttachments };
        } else if (Object.keys(updates).length > 0) {
            update.$set = updates;
        }

        if (Object.keys(update).length === 0) {
            return res.json({
                message: "Task updated successfully.",
                task: existingTask,
            });
        }

        const task = await Task.findOneAndUpdate(
            { _id: req.params.id },
            update,
            { returnDocument: "after", runValidators: true }
        );

        if (!task) {
            if (uploadedAttachments.length > 0) {
                await removeUploadedImages(uploadedAttachments);
            }
            return res.status(404).json({ message: "Task not found." });
        }

        if (uploadedAttachments.length > 0 && existingTask.attachments.length > 0) {
            await removeUploadedImages(existingTask.attachments);
        }

        notifyWorkspace(req, task, "updated");
        return res.json({   
            message: "Task updated successfully.",
            task,
        });
    } catch (error) {
        if (uploadedAttachments.length > 0) {
            await removeUploadedImages(uploadedAttachments);
        }
        console.error("Unable to update task:", error);
        return res.status(400).json({
            message: error.message || "Unable to update task.",
        });
    }
});

export default router;



