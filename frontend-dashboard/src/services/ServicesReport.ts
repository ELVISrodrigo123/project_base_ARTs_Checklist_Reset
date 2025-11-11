// services/RespuestaChecklistService.ts
import { RespuestaChecklist } from "../models/Report";
import { getSector } from "./Sector";

const API_URL = `${process.env.NEXT_PUBLIC_API_URL}/api/respuestas/`;

export const getRespuestas = async (): Promise<RespuestaChecklist[]> => {
  try {
    const response = await fetch(API_URL, {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`
      }
    });
    
    if (!response.ok) {
      throw new Error('Error al obtener las respuestas');
    }
    
    const data = await response.json();
    
    // Procesar las respuestas para asegurar la estructura
    const respuestasProcesadas = await Promise.all(data.map(async (respuesta: any) => {
      // Obtener el sector si no viene completo
      let sector = respuesta.formulario?.sector;
      if (sector && !sector.nombre) {
        try {
          sector = await getSector(sector.id);
        } catch (error) {
          console.error('Error al obtener sector:', error);
          sector = { id: sector.id, nombre: 'Desconocido', descripcion: '' };
        }
      }

      return {
        ...respuesta,
        usuario: {
          id: respuesta.usuario?.id || 0,
          username: respuesta.usuario_username || '',
          nombre_completo: respuesta.usuario_nombre_completo || '',
          grupo: respuesta.usuario_grupo || '',
          turno: respuesta.usuario_turno || ''
        },
        formulario: {
          ...respuesta.formulario,
          sector: sector || { id: 0, nombre: 'No especificado', descripcion: '' }
        },
        revision: respuesta.revision ? {
          ...respuesta.revision,
          usuario: {
            id: respuesta.revision.usuario?.id || 0,
            username: respuesta.revision.usuario_username || '',
            nombre_completo: respuesta.revision.usuario_nombre_completo || '',
            grupo: respuesta.revision.usuario_grupo || '',
            turno: respuesta.revision.usuario_turno || ''
          }
        } : undefined
      };
    }));

    return respuestasProcesadas;
    
  } catch (error) {
    console.error('Error en getRespuestas:', error);
    throw error;
  }
};