import mongoose from "mongoose";

const workspaceSchema = new mongoose.Schema(
    {
        workspaceName: {
            type: String,
            required: true,
            trim: true,
            minlength: 3,
            maxlength: 120,
        },

        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    { timestamps: true }
);

const Workspace = mongoose.model("Workspace", workspaceSchema, "workspaces");

export default Workspace;