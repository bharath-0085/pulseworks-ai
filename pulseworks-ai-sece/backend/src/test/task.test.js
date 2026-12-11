import express from "express";
import mongoose from "mongoose";
import tasksRouter from "../../routes/tasks.js";
import requireAuth from "../../middlewares/auth.js";
import { describe } from "@jest/globals";
import request from "supertest";
import jwt from "jsonwebtoken";

const app = new express();
app.use(express.json());
app.use("/api/tasks", requireAuth, tasksRouter);


mongoose.connect("mongodb://localhost:27017/Pulse-AI");
