export interface RevisionChecklist {
  id: number;
  fecha_revision: string;
  usuario_nombre_completo: string;
  usuario_grupo: string;
  usuario_turno: string;
  estado: "pendiente" | "revisado" | "observado";
  observaciones: string | null;
  respuesta: number;
  usuario: number | null;
}

export interface CreateRevisionPayload {
  respuesta: number;
  estado: "pendiente" | "revisado" | "observado";
  observaciones?: string;
  usuario?: number;
}

export interface UpdateRevisionPayload {
  estado?: "pendiente" | "revisado" | "observado";
  observaciones?: string;
}
