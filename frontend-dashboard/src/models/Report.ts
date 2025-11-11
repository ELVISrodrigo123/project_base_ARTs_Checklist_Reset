// models/Report.ts
export interface Sector {
  id: number;
  nombre: string;
  descripcion: string;
}

export interface FormularioChecklist {
  id: number;
  titulo: string;
  sector: Sector;
  item: string;
  aspecto_a_verificar: string;
  bueno: string;
  malo: string;
  comentarios: string;
  estado: string;
  version: string;
  codigo: string;
}

export interface RespuestaTarea {
  id: number;
  estado_bueno: boolean;
  estado_malo: boolean;
  comentario: string;
  respuesta: number;
  tarea: number;
}

export interface Usuario {
  id: number;
  username: string;
  nombre_completo: string;
  grupo: string;
  turno: string;
}

export interface RevisionChecklist {
  id: number;
  fecha_revision: string;
  usuario: Usuario;
  estado: string;
  observaciones: string;
}

export interface RespuestaChecklist {
  id: number;
  respuestas_tareas: RespuestaTarea[];
  usuario: Usuario;
  estado: string;
  fecha_respuesta: string;
  comentario_general: string;
  formulario: FormularioChecklist;
  revision?: RevisionChecklist;
}
