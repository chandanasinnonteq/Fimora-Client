import { API_BASE_URL, getClientInfo } from "../config/api";

const authHeaders = () => {
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const postCareProgram = async (path, payload = {}) => {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      ...getClientInfo(),
      ...payload,
    }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.description || "Failed to load care procedures");
  }

  return data;
};

export const getAllCarePrograms = async ({
  search = "",
  status = "",
  patientId = "",
  programType = "",
  page = 1,
  limit = 100,
} = {}) =>
  postCareProgram("/care-program/get-all", {
    search,
    status,
    patientId,
    programType,
    page,
    limit,
  });

export const getCareProgramById = async (programId) =>
  postCareProgram("/care-program/get-by-id", { programId });
