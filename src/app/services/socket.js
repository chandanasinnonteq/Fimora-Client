import { io } from "socket.io-client";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || "https://socket.fimora.care";

/** Shared test room. Provider and patient both join this id. */
export const SAMPLE_ROOM_ID = "CHAT-0009";

let socket = null;
const desiredRoomIds = new Set();
const joinedRoomIds = new Set();
const liveByRoom = new Map();
const liveListeners = new Set();

const rowsFromPayload = (payload) => {
  if (Array.isArray(payload?.messages)) return payload.messages.filter(Boolean);
  if (payload?.message) return [payload.message];
  return [];
};

export const appendLiveMessages = (roomId, rows) => {
  const id = String(roomId || "").trim();
  const incoming = Array.isArray(rows) ? rows.filter(Boolean) : [];
  if (!id || !incoming.length) return liveByRoom.get(id) || [];

  const prev = liveByRoom.get(id) || [];
  const seen = new Set(prev.map((row) => String(row.messageId || row._id || "")));
  const next = [...prev];
  incoming.forEach((row) => {
    const key = String(row.messageId || row._id || "");
    if (!key || seen.has(key)) return;
    seen.add(key);
    next.push(row);
  });
  liveByRoom.set(id, next);
  liveListeners.forEach((listener) => listener(id, next));
  return next;
};

export const subscribeLiveMessages = (roomId, handler) => {
  const id = String(roomId || "").trim();
  if (!id || typeof handler !== "function") return () => {};
  const listener = (changedId, messages) => {
    if (changedId === id) handler(messages);
  };
  liveListeners.add(listener);
  handler([...(liveByRoom.get(id) || [])]);
  return () => liveListeners.delete(listener);
};

const attachCoreListeners = (target) => {
  target.on("connect", () => {
    console.info("[patient-socket] connected", target.id, "→", SOCKET_URL);
    joinedRoomIds.clear();
    desiredRoomIds.forEach((roomId) => {
      target.emit("chat:join", { roomId }, (ack) => {
        if (ack?.status) joinedRoomIds.add(roomId);
      });
    });
  });

  target.on("connect_error", (error) => {
    console.error("[patient-socket] connect_error:", error?.message || error);
  });

  target.on("disconnect", (reason) => {
    console.warn("[patient-socket] disconnected:", reason);
  });

  target.on("chat:joined", (payload) => {
    const id = String(payload?.roomId || "").trim();
    if (id) joinedRoomIds.add(id);
    console.info("[patient-socket] joined room", payload);
  });

  target.on("chat:message", (payload) => {
    appendLiveMessages(String(payload?.roomId || "").trim(), rowsFromPayload(payload));
  });

  target.on("chat:error", (payload) => {
    console.error("[patient-socket] chat:error:", payload);
  });
};

export const connectChatSocket = () => {
  const token = localStorage.getItem("token") || "";
  if (!token) return null;

  if (!socket) {
    socket = io(SOCKET_URL, {
      autoConnect: false,
      path: "/socket.io",
      transports: ["polling", "websocket"],
      reconnection: true,
      reconnectionAttempts: 10,
      auth: { token },
      query: { token },
    });
    attachCoreListeners(socket);
  }

  if (!socket.connected) socket.connect();
  return socket;
};

export const disconnectChatSocket = () => {
  if (!socket) return;
  socket.removeAllListeners();
  socket.disconnect();
  socket = null;
  desiredRoomIds.clear();
  joinedRoomIds.clear();
};

export const joinChatRoom = (roomId) => {
  const id = String(roomId || "").trim();
  if (!id) return;
  desiredRoomIds.add(id);

  const emitJoin = () => {
    if (!socket?.connected) return;
    socket.emit("chat:join", { roomId: id }, (ack) => {
      if (ack?.status) joinedRoomIds.add(id);
      console.info("[patient-socket] chat:join ack", ack);
    });
  };

  if (socket?.connected) {
    emitJoin();
    return;
  }
  if (socket) socket.once("connect", emitJoin);
};

export const emitChatMessage = async (payload = {}) => {
  const roomId = String(payload.roomId || "").trim();
  const messages = Array.isArray(payload.messages)
    ? payload.messages
    : payload.message
      ? [payload.message]
      : [];

  if (!roomId) throw new Error("roomId is required to send a message");
  if (!messages.length) throw new Error("message is required");
  if (!socket) throw new Error("Socket is not connected");

  if (!socket.connected) {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Timed out waiting for the socket connection")), 8000);
      socket.once("connect", () => {
        clearTimeout(timer);
        resolve();
      });
      socket.connect();
    });
  }

  if (!joinedRoomIds.has(roomId)) {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Timed out joining the chat room")), 8000);
      socket.emit("chat:join", { roomId }, (ack) => {
        clearTimeout(timer);
        if (ack?.status) {
          joinedRoomIds.add(roomId);
          resolve(ack);
          return;
        }
        reject(new Error(ack?.description || "Could not join the chat room"));
      });
    });
  }

  const body = {
    roomId,
    careProgramId: payload.careProgramId || "",
    messages,
  };

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Timed out delivering the message to the room")), 8000);
    socket.emit("chat:message", body, (ack) => {
      clearTimeout(timer);
      if (ack?.status) {
        resolve(ack);
        return;
      }
      reject(new Error(ack?.description || "Socket server did not deliver the message"));
    });
  });
};
