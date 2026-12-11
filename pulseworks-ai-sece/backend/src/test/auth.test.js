import requireAuth from "../src/middlewares/auth.js";
import jwt from "jsonwebtoken";
import { afterEach, beforeEach, describe, expect, jest, test } from "@jest/globals";

describe("requireAuth", () => {
    const secret = "auth-test-secret";
    let originalSecret;
    let req;
    let res;
    let next;

    beforeEach(() => {
        originalSecret = process.env.JWT_SECRET;
        process.env.JWT_SECRET = secret;
        req = { headers: {} };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis(),
        };
        next = jest.fn();
    });

    afterEach(() => {
        if (originalSecret === undefined) {
            delete process.env.JWT_SECRET;
        } else {
            process.env.JWT_SECRET = originalSecret;
        }
    });

    const expectRejected = (status, message) => {
        requireAuth(req, res, next);

        expect(res.status).toHaveBeenCalledWith(status);
        expect(res.json).toHaveBeenCalledWith({ message });
        expect(next).not.toHaveBeenCalled();
        expect(req.user).toBeUndefined();
    };

    test.each([undefined, "", "Basic credentials", "Bearer"])(
        "rejects a missing or unsupported authorization header: %s",
        (header) => {
            req.headers.authorization = header;
            expectRejected(401, "Login required");
        }
    );

    test("rejects an empty bearer token", () => {
        req.headers.authorization = "Bearer ";
        expectRejected(401, "Invalid or expired token");
    });

    test("reports a missing JWT secret", () => {
        delete process.env.JWT_SECRET;
        req.headers.authorization = "Bearer token";
        expectRejected(500, "JWT secret is not configured");
    });

    test("rejects a malformed token", () => {
        req.headers.authorization = "Bearer invalid-token";
        expectRejected(401, "Invalid or expired token");
    });

    test("rejects a token signed with a different secret", () => {
        const token = jwt.sign({ userId: "user-123" }, "wrong-secret");
        req.headers.authorization = `Bearer ${token}`;
        expectRejected(401, "Invalid or expired token");
    });

    test("rejects an expired token", () => {
        const token = jwt.sign({ userId: "user-123" }, secret, { expiresIn: -1 });
        req.headers.authorization = `Bearer ${token}`;
        expectRejected(401, "Invalid or expired token");
    });

    test("rejects a token without a user ID", () => {
        const token = jwt.sign({ role: "member" }, secret);
        req.headers.authorization = `Bearer ${token}`;
        expectRejected(401, "Invalid or expired token");
    });

    test("attaches the decoded user and continues for a valid token", () => {
        const token = jwt.sign({ userId: "user-123", role: "member" }, secret);
        req.headers.authorization = `Bearer ${token}`;

        requireAuth(req, res, next);

        expect(req.user).toEqual(jwt.verify(token, secret));
        expect(next).toHaveBeenCalledTimes(1);
        expect(next).toHaveBeenCalledWith();
        expect(res.status).not.toHaveBeenCalled();
        expect(res.json).not.toHaveBeenCalled();
    });
});