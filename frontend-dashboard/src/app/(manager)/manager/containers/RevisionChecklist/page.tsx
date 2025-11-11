"use client";

import React, { useState, useEffect } from "react";
import { Box, Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, Checkbox, TextField, Typography, CircularProgress, Alert, Snackbar, Dialog, DialogTitle, DialogContent, DialogActions, IconButton, Chip, Card, CardHeader, CardContent, Divider, MenuItem, Select, } from "@mui/material";
import { Edit, Save, Cancel, Visibility, CheckCircle, Close } from "@mui/icons-material";
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { getRespuestas, updateRespuesta } from "@/services/RespuestaChecklistService";
import { TareaChecklistService } from "@/services/TareaChecklistService";
import { SelectorEstado } from "./EstadoChip/EstadoChip";
import { estadosConfig } from "./EstadoChip/EstadoChip";
import { RevisionChecklistService } from "@/services/RevisionChecklistService";
import { CustomUser } from '@/models/UserModel';
import { RevisionChecklist } from "@/models/RevisionChecklist";


interface RespuestaEnriquecida {
    id: number;
    formulario: number;
    formulario_titulo: string;
    usuario: number;
    usuario_nombre_completo: string;
    usuario_turno: 'Día' | 'Noche';
    usuario_grupo: 1 | 2 | 3 | 4;
    estado?: 'pendiente' | 'observado' | 'aprobado' | 'rechazado';
    fecha_respuesta: string;
    comentario_general: string;
    revision?: RevisionChecklist;
    estructura: {
        titulo_id: number;
        titulo_nombre: string;
        tareas: {
            id: number;
            tarea_id: number;
            descripcion: string;
            estado_bueno: boolean;
            estado_malo: boolean;
            comentario: string;
        }[];
    }[];
}

interface UserInfo {
    id: number;
    nombre: string;
    username: string;
    rol: string;
    turno: string;
    grupo: string;
}

export interface RevisionChipsProps {
    respuestaId: number;
}

const ChecklistDomo = ({ respuestaId }) => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('md'));
    const [respuestas, setRespuestas] = useState<RespuestaEnriquecida[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [editedRespuesta, setEditedRespuesta] = useState<RespuestaEnriquecida | null>(null);
    const [revisionDialogOpen, setRevisionDialogOpen] = useState(false);
    const [respuestaParaRevision, setRespuestaParaRevision] = useState<number | null>(null);
    const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
    const [currentUser, setCurrentUser] = useState<UserInfo | null>(null);
    const [revision, setRevision] = React.useState<RevisionChecklist | null>(null);

    useEffect(() => {
        const loadUser = () => {
            if (typeof window !== 'undefined') {
                const userData = localStorage.getItem('userInfo');
                if (userData) {
                    const user = JSON.parse(userData);
                    setCurrentUser({
                        id: user.id,
                        nombre: user.nombre || `${user.first_name} ${user.last_name}`.trim(),
                        username: user.username,
                        rol: user.role || 'Operador',
                        turno: user.shift_type || 'N/A',
                        grupo: user.shift_group || 'Sin grupo'
                    });
                }
            }
        };
        loadUser();
    }, []);


    React.useEffect(() => {
        let isMounted = true;

        const fetchData = async () => {
            try {
                const data = await RevisionChecklistService.getByRespuesta(respuestaId);
                if (isMounted) {
                    setRevision(data);
                }
            } catch (err) {
                if (isMounted) {
                    setError(err instanceof Error ? err.message : 'Error desconocido');
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        fetchData();

        return () => {
            isMounted = false;
        };
    }, [respuestaId]);



    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);
                // 1. Obtener todos los datos necesarios en paralelo
                const [respuestasData, estructuraCompleta, todasRevisiones] = await Promise.all([
                    getRespuestas(),
                    TareaChecklistService.getEstructuraCompleta(),
                    RevisionChecklistService.getAll() // Obtenemos todas las revisiones
                ]);

                // 2. Procesar cada respuesta individualmente
                const respuestasEnriquecidas = await Promise.all(
                    respuestasData.map(async respuesta => {
                        const formulario = estructuraCompleta.formularios.find(f => f.id === respuesta.formulario);

                        // 3. Buscar la revisión correspondiente a esta respuesta
                        const revisionRespuesta = todasRevisiones.find(r => r.respuesta === respuesta.id);

                        // 4. Procesar la estructura como lo tenías antes
                        const estructura = formulario?.titulos.map(titulo => {
                            const tareasRespuesta = respuesta.respuestas_tareas
                                .filter(rt => titulo.tareas.some(t => t.id === rt.tarea))
                                .map(rt => {
                                    const tareaCompleta = titulo.tareas.find(t => t.id === rt.tarea);
                                    return {
                                        ...rt,
                                        id: rt.id || 0,
                                        tarea_id: rt.tarea,
                                        descripcion: tareaCompleta?.descripcion || `Tarea ${rt.tarea}`
                                    };
                                });

                            return {
                                titulo_id: titulo.id,
                                titulo_nombre: titulo.nombre,
                                tareas: tareasRespuesta
                            };
                        }).filter(titulo => titulo?.tareas.length > 0) || [];

                        // 5. Retornar la respuesta enriquecida con su revisión
                        return {
                            ...respuesta,
                            formulario_titulo: formulario?.titulo || '',
                            usuario_nombre_completo: respuesta.usuario_nombre_completo || `Usuario ${respuesta.usuario}`,
                            estructura,
                            revision: revisionRespuesta ? {
                                ...revisionRespuesta,
                                // Asegúrate de mapear correctamente los campos de la revisión
                                usuario_nombre_completo: revisionRespuesta.usuario_nombre_completo,
                                usuario_turno: revisionRespuesta.usuario_turno,
                                usuario_grupo: revisionRespuesta.usuario_grupo,
                                fecha_revision: revisionRespuesta.fecha_revision,
                                estado: revisionRespuesta.estado,
                                observaciones: revisionRespuesta.observaciones
                            } : undefined
                        };
                    })
                );

                setRespuestas(respuestasEnriquecidas);
            } catch (err) {
                console.error("Error al cargar datos:", err);
                setError("No se pudieron cargar los datos. Intente nuevamente.");
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    const handleEdit = (respuesta: RespuestaEnriquecida) => {
        setEditingId(respuesta.id);
        setEditedRespuesta({ ...respuesta });
    };

    const handleAbrirRevision = (respuestaId: number) => {
        setRespuestaParaRevision(respuestaId);
        setRevisionDialogOpen(true);
    };

    const filtrarRespuestas = (respuestas: RespuestaEnriquecida[]) => {
        // Ordenar por fecha (más reciente primero)
        const ordenadas = [...respuestas].sort((a, b) =>
            new Date(b.fecha_respuesta).getTime() - new Date(a.fecha_respuesta).getTime()
        );

        // Filtrar para mantener solo la más reciente por formulario y turno
        const resultado = new Map<string, RespuestaEnriquecida>();

        ordenadas.forEach(respuesta => {
            const clave = `${respuesta.formulario}-${respuesta.usuario_turno}`;
            if (!resultado.has(clave)) {
                resultado.set(clave, respuesta);
            }
        });

        return Array.from(resultado.values());
    };

    const cargarUserInfo = async (): Promise<UserInfo> => {
        try {
            // 1. Intenta obtener de localStorage
            const storedUser = localStorage.getItem("currentUser");
            let userData: any = storedUser ? JSON.parse(storedUser) : {};

            // 2. Si no hay ID, intenta del token JWT
            if (!userData?.id) {
                const token = localStorage.getItem('token');
                if (token) {
                    try {
                        const payload = JSON.parse(atob(token.split('.')[1]));
                        userData.id = payload.userId || payload.sub;
                        userData.username = payload.username || userData.username;
                        // Guarda en localStorage para futuras referencias
                        localStorage.setItem("currentUser", JSON.stringify(userData));
                    } catch (e) {
                        console.error("Error al decodificar token:", e);
                        throw new Error("No se pudo decodificar el token de autenticación");
                    }
                }
            }

            // 3. Validación final del ID
            if (!userData?.id) {
                throw new Error("No se pudo obtener el ID del usuario. Por favor, inicie sesión nuevamente.");
            }

            const userInfo = {
                id: userData.id,
                nombre: `${userData.first_name || ''} ${userData.last_name || ''}`.trim(),
                username: userData.username || '',
                rol: userData.role || "Operador",
                turno: userData.shift_type || "N/A",
                grupo: userData.shift_group || "Sin grupo",
            };

            setUserInfo(userInfo);
            return userInfo;
        } catch (error) {
            console.error("Error crítico al cargar información del usuario:", error);
            // Forzar recarga para limpiar estado inconsistente
            localStorage.removeItem('token');
            localStorage.removeItem('currentUser');
            window.location.reload();
            throw error;
        }
    };

    const handleGuardarRevision = async (data: {
        observaciones: string;
        estado: 'pendiente' | 'revisado' | 'observado';
    }) => {
        if (!respuestaParaRevision) {
            setError('Seleccione una respuesta para revisar');
            return;
        }

        setLoading(true);
        setError(null);
        setSuccess(null);

        try {
            // 1. Validar usuario revisor
            let usuarioRevisor = currentUser;
            if (!usuarioRevisor?.id) {
                // Intentar cargar usuario si no está disponible
                usuarioRevisor = await cargarUserInfo();
                if (!usuarioRevisor?.id) {
                    throw new Error('Debe autenticarse para realizar revisiones');
                }
            }

            // 2. Validar que el usuario tiene permisos para revisar
            if (usuarioRevisor.rol !== 'jefe_area' && usuarioRevisor.rol !== 'capataz') {
                throw new Error('No tiene permisos para realizar revisiones');
            }

            // 3. Buscar la respuesta con validación
            const respuesta = respuestas.find(r => r.id === respuestaParaRevision);
            if (!respuesta) {
                throw new Error('Respuesta no encontrada');
            }

            // 4. Validar estado previo
            if (respuesta.revision?.estado === 'revisado') {
                throw new Error('Esta respuesta ya fue revisada y no puede modificarse');
            }

            // 5. Preparar payload con validaciones
            const payload = {
                ...data,
                usuario: Number(usuarioRevisor.id),
                respuesta: Number(respuestaParaRevision)
            };

            // 6. Operación CRUD con manejo de errores
            let revisionActualizada;
            if (respuesta.revision) {
                revisionActualizada = await RevisionChecklistService.update(
                    respuesta.revision.id,
                    payload
                );
            } else {
                revisionActualizada = await RevisionChecklistService.create(payload);
            }

            // 7. Actualizar estado local
            setRespuestas(prev => prev.map(r =>
                r.id === respuestaParaRevision ? {
                    ...r,
                    revision: {
                        ...revisionActualizada,
                        usuario_revisor: usuarioRevisor?.id || 0,
                        usuario_revisor_nombre: usuarioRevisor?.nombre || 'Anónimo',
                        fecha_revision: revisionActualizada.fecha_revision || new Date().toISOString()
                    },
                    estado: data.estado === 'revisado' ? 'aprobado' : 'observado'
                } : r
            ));

            setSuccess('Revisión guardada correctamente');
            setRevisionDialogOpen(false);

        } catch (error: any) {
            console.error('Error en handleGuardarRevision:', error);
            const mensajeError = error.message.includes('autenticación')
                ? 'Sesión expirada. Por favor, vuelva a iniciar sesión'
                : error.message;
            setError(mensajeError);
        } finally {
            setLoading(false);
        }
    };

    const handleCancelEdit = () => {
        setEditingId(null);
        setEditedRespuesta(null);
    };

    const RevisionDialog = ({
        open,
        onClose,
        respuestaId,
        revisionExistente,
        onGuardar
    }: {
        open: boolean;
        onClose: () => void;
        respuestaId: number;
        revisionExistente?: RespuestaEnriquecida['revision'];
        onGuardar: (data: {
            observaciones: string;
            estado: 'pendiente' | 'revisado' | 'observado';
        }) => Promise<void>;
    }) => {
        const [observaciones, setObservaciones] = useState(revisionExistente?.observaciones || '');
        const [estado, setEstado] = useState(revisionExistente?.estado || 'pendiente');
        const [loading, setLoading] = useState(false);
        const [error, setError] = useState<string | null>(null);

        const handleGuardar = async () => {
            try {
                setLoading(true);
                setError(null);
                await onGuardar({ observaciones, estado });
                onClose();
            } catch (err) {
                setError('Error al guardar la revisión');
                console.error(err);
            } finally {
                setLoading(false);
            }
        };

        return (
            <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
                <DialogTitle>
                    {revisionExistente ? 'Editar Revisión' : 'Crear Revisión'}
                </DialogTitle>
                <DialogContent>
                    {error && (
                        <Alert severity="error" sx={{ mb: 2 }}>
                            {error}
                        </Alert>
                    )}

                    <Box sx={{ mt: 2 }}>
                        <Typography variant="subtitle1" gutterBottom>
                            Estado de la revisión
                        </Typography>
                        <Select
                            fullWidth
                            value={estado}
                            onChange={(e) => setEstado(e.target.value as any)}
                            sx={{ mb: 3 }}
                        >
                            <MenuItem value="pendiente">Pendiente</MenuItem>
                            <MenuItem value="revisado">Revisado</MenuItem>
                            <MenuItem value="observado">Observado</MenuItem>
                        </Select>

                        <Typography variant="subtitle1" gutterBottom>
                            Observaciones
                        </Typography>
                        <TextField
                            fullWidth
                            multiline
                            rows={4}
                            value={observaciones}
                            onChange={(e) => setObservaciones(e.target.value)}
                            placeholder="Detalle las observaciones de la revisión"
                        />
                    </Box>
                </DialogContent>
                <DialogActions>
                    <Button onClick={onClose} color="secondary">
                        Cancelar
                    </Button>
                    <Button
                        onClick={handleGuardar}
                        color="primary"
                        disabled={loading}
                        startIcon={loading ? <CircularProgress size={20} /> : null}
                    >
                        Guardar
                    </Button>
                </DialogActions>
            </Dialog>
        );
    };


    const handleSave = async () => {
        if (!editedRespuesta) return;

        try {
            setLoading(true);
            const respuestasTareas = editedRespuesta.estructura.flatMap(titulo =>
                titulo.tareas.map(tarea => ({
                    id: tarea.id,
                    tarea: tarea.tarea_id,
                    estado_bueno: tarea.estado_bueno,
                    estado_malo: tarea.estado_malo,
                    comentario: tarea.comentario
                }))
            );

            const updatedRespuesta = await updateRespuesta(editedRespuesta.id, {
                comentario_general: editedRespuesta.comentario_general,
                respuestas_tareas: respuestasTareas
            });

            setRespuestas(respuestas.map(r =>
                r.id === updatedRespuesta.id ? {
                    ...r,
                    comentario_general: updatedRespuesta.comentario_general,
                    estructura: r.estructura.map(titulo => ({
                        ...titulo,
                        tareas: titulo.tareas.map(tarea => {
                            const updatedTarea = updatedRespuesta.respuestas_tareas.find(rt => rt.id === tarea.id);
                            return updatedTarea ? {
                                ...tarea,
                                estado_bueno: updatedTarea.estado_bueno,
                                estado_malo: updatedTarea.estado_malo,
                                comentario: updatedTarea.comentario
                            } : tarea;
                        })
                    }))
                } : r
            ));

            setSuccess("Respuesta actualizada correctamente");
            setEditingId(null);
            setEditedRespuesta(null);
        } catch (err) {
            console.error("Error al actualizar respuesta:", err); autenticado
            setError("No se pudo actualizar la respuesta. Intente nuevamente.");
        } finally {
            setLoading(false);
        }
    };

    const handleRespuestaChange = (tituloId: number, tareaId: number, field: string, value: any) => {
        if (!editedRespuesta) return;

        const nuevaRespuesta = JSON.parse(JSON.stringify(editedRespuesta));

        setEditedRespuesta({
            ...nuevaRespuesta,
            estructura: nuevaRespuesta.estructura.map(titulo => {
                if (titulo.titulo_id === tituloId) {
                    return {
                        ...titulo,
                        tareas: titulo.tareas.map(tarea => {
                            if (tarea.id === tareaId) {
                                if (field === 'estado_bueno') {
                                    return {
                                        ...tarea,
                                        estado_bueno: value,
                                        estado_malo: value ? false : tarea.estado_malo
                                    };
                                } else if (field === 'estado_malo') {
                                    return {
                                        ...tarea,
                                        estado_malo: value,
                                        estado_bueno: value ? false : tarea.estado_bueno
                                    };
                                } else {
                                    return {
                                        ...tarea,
                                        [field]: value
                                    };
                                }
                            }
                            return tarea;
                        })
                    };
                }
                return titulo;
            })
        });
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleString('es-ES', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };


    const [revisions, setRevisions] = React.useState<any[]>([]);

    React.useEffect(() => {
        const fetchData = async () => {
            try {
                const data = await RevisionChecklistService.getAll();
                setRevisions(data);
            } catch (error) {
                console.error('Error fetching revisions:', error);
            }
        };
        fetchData();
    }, []);


    return (
        <Box sx={{ p: isMobile ? 2 : 4 }}>
            <Typography variant="h4" sx={{ mb: 3, fontWeight: 'bold' }}>
                CheckList Respuestas
            </Typography>

            {error && (
                <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
                    {error}
                </Alert>
            )}

            {success && (
                <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccess(null)}>
                    {success}
                </Alert>
            )}

            {loading && respuestas.length === 0 ? (
                <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
                    <CircularProgress />
                </Box>
            ) : respuestas.length === 0 ? (
                <Typography variant="body1" sx={{ mt: 2 }}>
                    No hay respuestas registradas.
                </Typography>
            ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {filtrarRespuestas(respuestas).map(respuesta => (
                        <Card key={`${respuesta.formulario}-${respuesta.usuario_turno}`}>
                            <CardHeader
                                title={
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                                        <Typography variant="h6" component="div">
                                            {respuesta.formulario_titulo}
                                        </Typography>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                            {respuesta.revision && (
                                                <>
                                                    <Chip
                                                        label={`Revisor: ${respuesta.revision.usuario_nombre_completo}`}
                                                        size="small"
                                                        variant="outlined"
                                                    />
                                                    <Chip
                                                        label={`Estado: ${respuesta.revision.estado}`}
                                                        size="small"
                                                        variant="outlined"
                                                        color={
                                                            respuesta.revision.estado === 'revisado' ? 'success' :
                                                                respuesta.revision.estado === 'pendiente' ? 'warning' :
                                                                    'error'
                                                        }
                                                    />
                                                    <Chip
                                                        label={`Fecha rev.: ${formatDate(respuesta.revision.fecha_revision)}`}
                                                        size="small"
                                                        variant="outlined"
                                                    />
                                                </>
                                            )}
                                            <Button
                                                variant="outlined"
                                                onClick={() => handleAbrirRevision(respuesta.id)}
                                                startIcon={<Visibility />}
                                                size="small"
                                            >
                                                {respuesta.revision ? 'Ver Revisión' : 'Crear Revisión'}
                                            </Button>
                                            {editingId !== respuesta.id ? (
                                                <>
                                                    <IconButton
                                                        onClick={() => handleEdit(respuesta)}
                                                        color="success"
                                                        disabled={loading}
                                                    >
                                                        <Edit />
                                                    </IconButton>
                                                    <SelectorEstado
                                                        value={respuesta.estado}
                                                        onChange={async (newEstado) => {
                                                            try {
                                                                // Bloquear el selector durante la actualización
                                                                setEditingId(respuesta.id);

                                                                const updated = await updateRespuesta(respuesta.id, {
                                                                    estado: newEstado
                                                                });

                                                                // Actualizar el estado global
                                                                setRespuestas(prev => prev.map(r =>
                                                                    r.id === respuesta.id ? { ...r, estado: updated.estado } : r
                                                                ));

                                                                setSuccess(`Estado actualizado a: ${estadosConfig[newEstado].label}`);
                                                                setTimeout(() => setSuccess(null), 3000);

                                                            } catch (error) {
                                                                console.error("Error al actualizar:", error);
                                                                setError("Error al cambiar el estado");
                                                                setTimeout(() => setError(null), 3000);

                                                                // Forzar re-render para volver al valor anterior
                                                                setRespuestas(prev => [...prev]);
                                                            } finally {
                                                                setEditingId(null);
                                                            }
                                                        }}
                                                        disabled={editingId !== null}
                                                    />


                                                </>
                                            ) : (
                                                <>
                                                    <IconButton
                                                        onClick={handleSave}
                                                        color="success"
                                                        disabled={loading}
                                                    >
                                                        <Save />
                                                    </IconButton>
                                                    <IconButton
                                                        onClick={handleCancelEdit}
                                                        color="error"
                                                        disabled={loading}
                                                    >
                                                        <Cancel />
                                                    </IconButton>
                                                </>
                                            )}
                                        </Box>
                                    </Box>
                                }
                                subheader={
                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
                                        <Chip
                                            label={`Usuario: ${respuesta.usuario_nombre_completo} `}
                                            size="small"
                                            variant="outlined"
                                        />
                                        <Chip
                                            label={`Turno: ${respuesta.usuario_turno} `}
                                            size="small"
                                            variant="outlined"
                                        />
                                        <Chip
                                            label={`Grupo: ${respuesta.usuario_grupo}`}
                                            size="small"
                                            variant="outlined"
                                        />
                                        <Chip
                                            label={`Estado: ${respuesta.estado}`}
                                            size="small"
                                            variant="outlined"
                                        />
                                        <Chip
                                            label={`Fecha: ${formatDate(respuesta.fecha_respuesta)}`}
                                            size="small"
                                            variant="outlined"
                                        />

                                    </Box>
                                }
                            />

                            <CardContent>
                                <Divider sx={{ my: 2 }} />

                                <TableContainer component={Paper} sx={{ mb: 2 }}>
                                    <Table size="small">
                                        <TableHead>
                                            <TableRow>
                                                <TableCell sx={{ fontWeight: 'bold' }}>Título</TableCell>
                                                <TableCell sx={{ fontWeight: 'bold' }}>Tarea</TableCell>
                                                <TableCell sx={{ fontWeight: 'bold', width: '100px' }} align="center">SI</TableCell>
                                                <TableCell sx={{ fontWeight: 'bold', width: '100px' }} align="center">NO</TableCell>
                                                <TableCell sx={{ fontWeight: 'bold' }}>Comentario</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {respuesta.estructura.map(titulo => (
                                                <React.Fragment key={titulo.titulo_id}>
                                                    {titulo.tareas.map((tarea, index) => (
                                                        <TableRow key={`${titulo.titulo_id}-${tarea.id}`}>
                                                            {index === 0 && (
                                                                <TableCell
                                                                    rowSpan={titulo.tareas.length}
                                                                    sx={{
                                                                        fontWeight: 'bold',
                                                                        verticalAlign: 'top'
                                                                    }}
                                                                >
                                                                    {titulo.titulo_nombre}
                                                                </TableCell>
                                                            )}
                                                            <TableCell>
                                                                {tarea.descripcion}
                                                            </TableCell>
                                                            <TableCell align="center">
                                                                {editingId === respuesta.id ? (
                                                                    <Checkbox
                                                                        checked={tarea.estado_bueno}
                                                                        onChange={(e) =>
                                                                            handleRespuestaChange(
                                                                                titulo.titulo_id,
                                                                                tarea.id,
                                                                                'estado_bueno',
                                                                                e.target.checked
                                                                            )
                                                                        }
                                                                        color="success"
                                                                    />
                                                                ) : (
                                                                    <Checkbox
                                                                        checked={tarea.estado_bueno}
                                                                        disabled
                                                                        color="primary"
                                                                    />
                                                                )}
                                                            </TableCell>
                                                            <TableCell align="center">
                                                                {editingId === respuesta.id ? (
                                                                    <Checkbox
                                                                        checked={tarea.estado_malo}
                                                                        onChange={(e) =>
                                                                            handleRespuestaChange(
                                                                                titulo.titulo_id,
                                                                                tarea.id,
                                                                                'estado_malo',
                                                                                e.target.checked
                                                                            )
                                                                        }
                                                                        color="error"
                                                                    />
                                                                ) : (
                                                                    <Checkbox
                                                                        checked={tarea.estado_malo}
                                                                        disabled
                                                                        color="error"
                                                                    />
                                                                )}
                                                            </TableCell>
                                                            <TableCell>
                                                                {editingId === respuesta.id ? (
                                                                    <TextField
                                                                        fullWidth
                                                                        size="small"
                                                                        value={
                                                                            editedRespuesta?.estructura
                                                                                .find(t => t.titulo_id === titulo.titulo_id)?.tareas
                                                                                .find(ta => ta.id === tarea.id)?.comentario || ''
                                                                        }
                                                                        onChange={(e) => {
                                                                            handleRespuestaChange(
                                                                                titulo.titulo_id,
                                                                                tarea.id,
                                                                                'comentario',
                                                                                e.target.value
                                                                            );
                                                                        }}
                                                                        inputProps={{
                                                                            'aria-label': 'Comentario de la tarea',
                                                                        }}
                                                                    />
                                                                ) : (
                                                                    <Typography variant="body2">
                                                                        {tarea.comentario || ""}
                                                                    </Typography>
                                                                )}
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </React.Fragment>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </TableContainer>

                                {editingId === respuesta.id ? (
                                    <TextField
                                        fullWidth
                                        multiline
                                        rows={2}
                                        value={editedRespuesta?.comentario_general || ''}
                                        onChange={(e) => setEditedRespuesta({
                                            ...editedRespuesta!,
                                            comentario_general: e.target.value
                                        })}
                                        label="Comentario general"
                                        variant="outlined"
                                        sx={{ mb: 3 }}
                                    />
                                ) : (
                                    <Box sx={{ mb: 3 }}>
                                        <Typography variant="subtitle2">
                                            Comentario general:
                                        </Typography>
                                        <Typography variant="body1">
                                            {respuesta.comentario_general || ""}
                                        </Typography>
                                    </Box>
                                )}
                            </CardContent>
                        </Card>
                    ))}
                </Box>
            )}
            <RevisionDialog
                open={revisionDialogOpen}
                onClose={() => setRevisionDialogOpen(false)}
                respuestaId={respuestaParaRevision || 0}
                revisionExistente={
                    respuestaParaRevision
                        ? respuestas.find(r => r.id === respuestaParaRevision)?.revision
                        : undefined
                }
                onGuardar={handleGuardarRevision}
            />

        </Box>
    );
};

export default ChecklistDomo;