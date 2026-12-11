import express from "express";
import dotenv from "dotenv";
import taskRouter from './routes/tasks.js';
import aiRouter from "./routes/ai.js";
import mongoose from "mongoose";
import userRouter from "./routes/users.js";
import cors from "cors";
import authRouter from "./routes/auth.js";
import requireAuth from "./middlewares/auth.js";
import http from "node:http";
import { Server as SocketIOServer } from "socket.io";
import jwt from "jsonwebtoken";
import { isWorkspaceMember } from "./models/wsUsermap.js";
import { workspaceRouter } from "./routes/users.js";
import { setIO } from "./sockets/sockets.js";
import dns from "node:dns";
dns.setServers(["8.8.8.8", "8.8.4.4"]);
dotenv.config({ path: new URL("../.env", import.meta.url), override: false });

const app = express();
const httpServer = http.createServer(app);
const io = new SocketIOServer(httpServer, {
    cors: { origin: true },
});
setIO(io);
app.set("io", io);

io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error("Authentication required."));

    try {
        const user = jwt.verify(token, process.env.JWT_SECRET);
        socket.data.userId = user.userId;
        return next();
    } catch {
        return next(new Error("Invalid or expired token."));
    }
});

io.on("connection", (socket) => {
    socket.on("workspace:join", async (workspaceId, acknowledge = () => { }) => {
        try {
            if (
                !mongoose.isValidObjectId(workspaceId) ||
                !(await isWorkspaceMember(workspaceId, socket.data.userId))
            ) {
                acknowledge({ error: "Workspace not found or access denied." });
                return;
            }
            await socket.join(`workspace:${workspaceId}`);
            acknowledge({ joined: true });
        } catch (error) {
            console.error("Unable to join workspace socket room:", error);
            acknowledge({ error: "Unable to join workspace updates." });
        }
    });

    socket.on("workspace:leave", (workspaceId) => {
        if (mongoose.isValidObjectId(workspaceId)) {
            socket.leave(`workspace:${workspaceId}`);
        }
    });
});

app.use(express.json());
app.use(cors());
//Middleware

app.use((req, res, next) => {

    if (req.path.startsWith('/api')) {
        console.log("Internal API")
    }
    console.log("Recieved Request:", req.method, req.path);
    next();
})


app.get("/api/health", (req, res) => {
    res.json({
        application: "PulseWorks AI",
        status: "running"
    });
});

app.use('/api/tasks', requireAuth, taskRouter);
app.use('/api/ai', requireAuth, aiRouter);
app.use('/api/workspaces', requireAuth, workspaceRouter);
app.use('/api/user', userRouter);
app.use('/api/auth/', authRouter);
app.get("/", (req, res) => {
    res.json({
        Name: "Bharath",
    });
});
mongoose.connect(process.env.MONGO_URL).then(() => {
    console.log("MongoDB connected");
    httpServer.listen(5000, () => {
        console.log("API running at http://localhost:5000");
    });
}).catch((error) => {
    console.error("Could not start the application:", error.message);
    process.exit(1);
});

