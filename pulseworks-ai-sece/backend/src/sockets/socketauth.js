import jwt from "jsonwebtoken";

const socketAuth = (socket, next) => {
    const token = socket.handshake.auth.token;
    if(!token) {
        // socket.emit("Not authenticated");
        return next(new Error("Not authenticated"));
    }
    socket.user = jwt.verify(token, 'some-random-long-string');
    next();
};

export default socketAuth;