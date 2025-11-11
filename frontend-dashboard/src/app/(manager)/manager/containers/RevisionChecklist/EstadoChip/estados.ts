export type Estado = "pendiente" | "observado" | "aprobado" | "rechazado";

export const estadosConfig: Record<Estado, { color: string; label: string }> = {
  pendiente: { color: "warning", label: "Pendiente" },
  observado: { color: "info", label: "Observado" },
  aprobado: { color: "success", label: "Aprobado" },
  rechazado: { color: "error", label: "Rechazado" },
};
