let io;

export const setIO = (socketServer) => {
    io = socketServer;
};

export const getIO = () => {
    if (!io) {
        throw new Error("Socket.IO server has not been initialized.");
    }

    return io;
};