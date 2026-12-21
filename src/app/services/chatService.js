import { API_BASE_URL, getClientInfo } from "../config/api";

const authHeaders = () => {
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const firstData = (body) => {
  const rows = body?.data;
  if (Array.isArray(rows) && rows.length) return rows[0];
  if (rows && typeof rows === "object" && !Array.isArray(rows)) return rows;
  return null;
};

/** Resolve the same care-program room the provider app joins. Does not load messages. */
export const ensureChatRoom = async ({ careProgramId, patientId, orgId } = {}) => {
  const response = await fetch(`${API_BASE_URL}/chat-rooms/ensure`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      ...getClientInfo(),
      careProgramId,
      ...(patientId ? { patientId } : {}),
      ...(orgId ? { orgId } : {}),
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Failed to open chat room");
  }

  return firstData(data);
};

/** Direct patient ↔ doctor room (e.g. Contact Care Team from a Health Feed). */
export const ensureDoctorChatRoom = async ({
  patientId,
  doctorId,
  doctorName,
  orgId,
} = {}) => {
  const response = await fetch(`${API_BASE_URL}/chat-rooms/doctor/ensure`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      ...getClientInfo(),
      ...(patientId ? { patientId } : {}),
      ...(doctorId ? { doctorId } : {}),
      ...(doctorName ? { doctorName } : {}),
      ...(orgId ? { orgId } : {}),
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Failed to open doctor chat");
  }

  return firstData(data);
};

/** Help & Support room for the signed-in patient. Never calls the care-program ensure route. */
export const ensureSupportChatRoom = async ({ patientId, orgId } = {}) => {
  const response = await fetch(`${API_BASE_URL}/chat-rooms/support/ensure`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      ...getClientInfo(),
      ...(patientId ? { patientId } : {}),
      ...(orgId ? { orgId } : {}),
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Failed to open support chat");
  }

  return firstData(data);
};

/** Load saved chat_messages for a room (MongoDB history). */
export const getChatMessagesByRoom = async (roomId, { limit = 200 } = {}) => {
  const id = String(roomId || "").trim();
  if (!id) throw new Error("roomId is required");

  const params = new URLSearchParams({ limit: String(limit) });
  const response = await fetch(
    `${API_BASE_URL}/chat-messages/room/${encodeURIComponent(id)}?${params}`,
    { headers: authHeaders() }
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Failed to load chat history");
  }
  return Array.isArray(data.data) ? data.data : [];
};

/** Persist a message in MongoDB, then caller emits over Socket.IO for live delivery. */
export const createChatMessage = async ({
  roomId,
  senderId,
  senderRole = "patient",
  message,
  messageType = "text",
  attachments = [],
} = {}) => {
  const response = await fetch(`${API_BASE_URL}/chat-messages/create`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      ...getClientInfo(),
      roomId,
      senderId,
      senderRole,
      message,
      messageType,
      attachments,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Failed to save chat message");
  }

  const rows = Array.isArray(data.data) ? data.data : [];
  return {
    ...data,
    message: rows[0] || firstData(data),
    messages: rows,
  };
};

/** Upload a PDF, JPEG, or image. Returns { url, fileName, fileType, fileSize }. */
export const uploadChatAttachment = async (file, { roomId } = {}) => {
  const formData = new FormData();
  formData.append("file", file);
  if (roomId) formData.append("roomId", roomId);
  const info = getClientInfo();
  formData.append("source", info.source);
  formData.append("type", info.type);

  const token = localStorage.getItem("token");
  const response = await fetch(`${API_BASE_URL}/chat-messages/upload-attachment`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Failed to upload attachment");
  }

  const attachment = firstData(data);
  if (!attachment?.url) throw new Error("Upload did not return a file URL.");
  return attachment;
};
