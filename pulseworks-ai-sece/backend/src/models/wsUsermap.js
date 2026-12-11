import mongoose from "mongoose";
import Workspace from "./Workspace.js";

const wsUserMappingSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    workspaceId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Workspace",
        required: true,
    },
    role: {
        type: String,
        enum: ["admin", "member"],
        default: "member",
    },
});

wsUserMappingSchema.index({ userId: 1, workspaceId: 1 }, { unique: true });

const WorkspaceMember = mongoose.model(
    "WorkspaceMember",
    wsUserMappingSchema,
    "wsUserMapping"
);

export const isWorkspaceMember = async (workspaceId, userId) => {
    const [workspace, membership] = await Promise.all([
        Workspace.exists({ _id: workspaceId, userId }),
        WorkspaceMember.exists({ workspaceId, userId }),
    ]);

    return Boolean(workspace || membership);
};

export default WorkspaceMember;