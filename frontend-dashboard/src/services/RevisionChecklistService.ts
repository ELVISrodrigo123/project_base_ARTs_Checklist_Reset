import axios from "axios";
import {
  RevisionChecklist,
  CreateRevisionPayload,
  UpdateRevisionPayload,
} from "../models/RevisionChecklist";

const API_BASE_URL = `${process.env.NEXT_PUBLIC_API_URL}/api/revisiones/`;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export const RevisionChecklistService = {
  async getAll(): Promise<RevisionChecklist[]> {
    try {
      const response = await api.get<RevisionChecklist[]>("");
      return response.data;
    } catch (error: any) {
      console.error("Error al obtener revisiones:", error);
      throw new Error(
        error.response?.data?.message || "Error al cargar las revisiones"
      );
    }
  },

  async create(payload: CreateRevisionPayload): Promise<RevisionChecklist> {
    try {
      // Obtener usuario del token si no se proporcionó
      if (!payload.usuario) {
        const token = localStorage.getItem("token");
        if (token) {
          const userData = JSON.parse(atob(token.split(".")[1]));
          payload.usuario = userData.user_id;
        }
      }

      const response = await api.post<RevisionChecklist>("", payload);
      return response.data;
    } catch (error: any) {
      console.error("Error al crear revisión:", {
        error: error.response?.data || error.message,
        payload,
      });

      let errorMessage = "ya fue revisado";
      if (error.response?.status === 401) {
        errorMessage = "No autorizado. Por favor inicie sesión";
      } else if (error.response?.data?.detail) {
        errorMessage = error.response.data.detail;
      }

      throw new Error(errorMessage);
    }
  },

  async update(
    id: number,
    payload: UpdateRevisionPayload
  ): Promise<RevisionChecklist> {
    try {
      const response = await api.patch<RevisionChecklist>(`${id}/`, payload);
      return response.data;
    } catch (error: any) {
      console.error(`Error al actualizar revisión ${id}:`, error);

      let errorMessage = "Error al actualizar la revisión";
      if (error.response?.status === 401) {
        errorMessage = "No autorizado. Por favor inicie sesión";
      } else if (error.response?.data?.detail) {
        errorMessage = error.response.data.detail;
      }

      throw new Error(errorMessage);
    }
  },

  async getByRespuesta(respuestaId: number): Promise<RevisionChecklist | null> {
    try {
      const response = await api.get<RevisionChecklist[]>(
        `?respuesta=${respuestaId}`
      );
      return response.data.length > 0 ? response.data[0] : null;
    } catch (error: any) {
      console.error(
        `Error al obtener revisión para respuesta ${respuestaId}:`,
        error
      );
      throw new Error(
        error.response?.data?.message || "Error al cargar la revisión"
      );
    }
  },

  async delete(id: number): Promise<boolean> {
    try {
      await api.delete(`${id}/`);
      return true;
    } catch (error: any) {
      console.error(`Error al eliminar revisión ${id}:`, error);
      throw new Error(
        error.response?.data?.message || "Error al eliminar la revisión"
      );
    }
  },
  async getRevisionsByRespuestaForPdf(respuestaId: number): Promise<any[]> {
    try {
      const response = await api.get<RevisionChecklist[]>(
        `?respuesta=${respuestaId}`
      );

      // Mapear todas las revisiones encontradas
      return response.data.map((revision) => ({
        id: revision.id || "N/A",
        fecha_revision: revision.fecha_revision || "Fecha no disponible",
        usuario_nombre_completo:
          revision.usuario_nombre_completo || "Usuario desconocido",
        usuario_grupo: revision.usuario_grupo || "Grupo no especificado",
        usuario_turno: revision.usuario_turno || "Turno no especificado",
        estado: revision.estado || "pendiente",
        observaciones: revision.observaciones || "Sin observaciones",
        respuesta_id: revision.respuesta || "N/A",
      }));
    } catch (error: any) {
      console.error(
        `Error al obtener revisiones para respuesta ${respuestaId} para PDF:`,
        error
      );
      throw new Error(
        error.response?.data?.message ||
          "Error al cargar las revisiones para PDF"
      );
    }
  },
};
