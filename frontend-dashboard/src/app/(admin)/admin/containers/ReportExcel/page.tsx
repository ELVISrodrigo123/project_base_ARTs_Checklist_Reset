"use client"
import React, { useState, useEffect } from 'react';
import { getRespuestas } from '@/services/RespuestaChecklistService';
import * as XLSX from 'xlsx-js-style';
import { RespuestaChecklist, RespuestaTarea } from '@/models/RespuestaChecklist';
import {
    Container,
    Paper,
    Typography,
    Select,
    MenuItem,
    FormControl,
    InputLabel,
    Button,
    CircularProgress,
    Alert,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Chip,
    Grid,
    Box
} from '@mui/material';
import { Check, Close } from '@mui/icons-material';

const ChecklistReport: React.FC = () => {
    const [respuestas, setRespuestas] = useState<RespuestaChecklist[]>([]);
    const [filteredRespuestas, setFilteredRespuestas] = useState<RespuestaChecklist[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);
    const [filters, setFilters] = useState({
        estadoBueno: null as boolean | null,
        estadoMalo: null as boolean | null,
        estadoGeneral: ''
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                const data = await getRespuestas();
                setRespuestas(data);
                setFilteredRespuestas(data);
                setLoading(false);
            } catch (err) {
                setError('Error al cargar los datos');
                setLoading(false);
                console.error(err);
            }
        };

        fetchData();
    }, []);

    useEffect(() => {
        applyFilters();
    }, [filters, respuestas]);

    const applyFilters = () => {
        let result = [...respuestas];

        if (filters.estadoBueno !== null) {
            result = result.map(respuesta => ({
                ...respuesta,
                respuestas_tareas: respuesta.respuestas_tareas.filter(
                    tarea => tarea.estado_bueno === filters.estadoBueno
                )
            })).filter(respuesta => respuesta.respuestas_tareas.length > 0);
        }

        if (filters.estadoMalo !== null) {
            result = result.map(respuesta => ({
                ...respuesta,
                respuestas_tareas: respuesta.respuestas_tareas.filter(
                    tarea => tarea.estado_malo === filters.estadoMalo
                )
            })).filter(respuesta => respuesta.respuestas_tareas.length > 0);
        }

        if (filters.estadoGeneral) {
            result = result.filter(respuesta =>
                respuesta.estado.toLowerCase().includes(filters.estadoGeneral.toLowerCase())
            );
        }

        setFilteredRespuestas(result);
    };

    const exportToExcel = () => {
        const excelData = [];

        for (const respuesta of filteredRespuestas) {
            for (const tarea of respuesta.respuestas_tareas) {
                excelData.push({
                    'ID Respuesta': respuesta.id,
                    'Usuario': respuesta.usuario_nombre_completo,
                    'Username': respuesta.usuario_username,
                    'Grupo': respuesta.usuario_grupo,
                    'Turno': respuesta.usuario_turno,
                    'Estado General': respuesta.estado,
                    'Fecha Respuesta': new Date(respuesta.fecha_respuesta).toLocaleDateString(),
                    'Comentario General': respuesta.comentario_general || 'Sin comentario',
                    'ID Tarea': tarea.id,
                    'Tarea ID': tarea.tarea,
                    'Estado Bueno': tarea.estado_bueno ? 'SÍ' : 'NO',
                    'Estado Malo': tarea.estado_malo ? 'SÍ' : 'NO',
                    'Comentario Tarea': tarea.comentario || 'Sin comentario'
                });
            }
        }

        // Crear libro de Excel
        const wb = XLSX.utils.book_new();
        const ws = XLSX.utils.json_to_sheet(excelData);

        // Definir estilos
        const headerStyle = {
            font: {
                bold: true,
                color: { rgb: "FFFFFF" },
                sz: 12
            },
            fill: {
                fgColor: { rgb: "2C3E50" },
                patternType: "solid"
            },
            alignment: {
                horizontal: "center",
                vertical: "center",
                wrapText: true
            },
            border: {
                top: { style: "thin", color: { rgb: "000000" } },
                bottom: { style: "thin", color: { rgb: "000000" } },
                left: { style: "thin", color: { rgb: "000000" } },
                right: { style: "thin", color: { rgb: "000000" } }
            }
        };

        const cellStyle = {
            font: {
                sz: 11
            },
            alignment: {
                vertical: "center",
                wrapText: true
            },
            border: {
                top: { style: "thin", color: { rgb: "DDDDDD" } },
                bottom: { style: "thin", color: { rgb: "DDDDDD" } },
                left: { style: "thin", color: { rgb: "DDDDDD" } },
                right: { style: "thin", color: { rgb: "DDDDDD" } }
            }
        };

        // Aplicar estilos a los encabezados
        const range = XLSX.utils.decode_range(ws['!ref'] || 'A1:Z1');
        for (let C = range.s.c; C <= range.e.c; ++C) {
            const cell = XLSX.utils.encode_cell({ c: C, r: 0 });
            ws[cell].s = headerStyle;
        }

        // Aplicar estilos a las celdas de datos
        for (let R = 1; R <= excelData.length; ++R) {
            for (let C = range.s.c; C <= range.e.c; ++C) {
                const cell = XLSX.utils.encode_cell({ c: C, r: R });
                if (!ws[cell]) continue;
                ws[cell].s = cellStyle;

                // Centrar columnas de estado
                if (['Estado Bueno', 'Estado Malo'].includes(ws[XLSX.utils.encode_cell({ c: C, r: 0 })].v)) {
                    ws[cell].s.alignment = { ...ws[cell].s.alignment, horizontal: "center" };
                }
            }
        }

        // Definir anchos de columnas (en caracteres)
        const colWidths = [
            { wch: 10 },  // ID Respuesta
            { wch: 20 },  // Usuario
            { wch: 15 },  // Username
            { wch: 10 },  // Grupo
            { wch: 10 },  // Turno
            { wch: 15 },  // Estado General
            { wch: 15 },  // Fecha Respuesta
            { wch: 30 },  // Comentario General
            { wch: 10 },  // ID Tarea
            { wch: 10 },  // Tarea ID
            { wch: 12 },  // Estado Bueno
            { wch: 12 },  // Estado Malo
            { wch: 30 }   // Comentario Tarea
        ];

        ws['!cols'] = colWidths;

        // Congelar la primera fila (encabezados)
        ws['!freeze'] = { xSplit: 0, ySplit: 1, topLeftCell: 'A2', activePane: 'bottomRight' };

        // Auto-filtro
        ws['!autofilter'] = { ref: XLSX.utils.encode_range(range) };

        // Añadir hoja al libro
        XLSX.utils.book_append_sheet(wb, ws, "Reporte Checklist");

        // Generar fecha para el nombre del archivo
        const fecha = new Date();
        const fechaStr = `${fecha.getFullYear()}-${(fecha.getMonth() + 1).toString().padStart(2, '0')}-${fecha.getDate().toString().padStart(2, '0')}`;

        // Exportar el archivo
        XLSX.writeFile(wb, `Reporte_Checklist_${fechaStr}.xlsx`);
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', my: 4 }}>
                <CircularProgress />
            </Box>
        );
    }

    if (error) {
        return (
            <Container maxWidth="lg">
                <Alert severity="error" sx={{ my: 2 }}>{error}</Alert>
            </Container>
        );
    }

    return (
        <Container maxWidth="xl" sx={{ my: 4 }}>
            <Paper elevation={3} sx={{ p: 3 }}>
                <Typography variant="h4" component="h1" gutterBottom sx={{ mb: 3, fontWeight: 'bold' }}>
                    Reporte de Checklist
                </Typography>

                {/* Filtros */}
                <Grid container spacing={2} sx={{ mb: 3 }}>
                    {/* Filtro Estado Bueno */}
                    <Grid item xs={12} sm={6} md={4}>
                        <FormControl fullWidth size="small">
                            <InputLabel>Estado Bueno</InputLabel>
                            <Select
                                value={filters.estadoBueno === null ? 'null' : filters.estadoBueno ? 'true' : 'false'}
                                label="Estado Bueno"
                                onChange={(e) => setFilters({
                                    ...filters,
                                    estadoBueno: e.target.value === 'null' ? null : e.target.value === 'true'
                                })}
                            >
                                <MenuItem value="null">Todos</MenuItem>
                                <MenuItem value="true">Sí</MenuItem>
                                <MenuItem value="false">No</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>

                    {/* Filtro Estado Malo */}
                    <Grid item xs={12} sm={6} md={4}>
                        <FormControl fullWidth size="small">
                            <InputLabel>Estado Malo</InputLabel>
                            <Select
                                value={filters.estadoMalo === null ? 'null' : filters.estadoMalo ? 'true' : 'false'}
                                label="Estado Malo"
                                onChange={(e) => setFilters({
                                    ...filters,
                                    estadoMalo: e.target.value === 'null' ? null : e.target.value === 'true'
                                })}
                            >
                                <MenuItem value="null">Todos</MenuItem>
                                <MenuItem value="true">Sí</MenuItem>
                                <MenuItem value="false">No</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>

                    {/* Filtro Estado General */}
                    <Grid item xs={12} sm={6} md={4}>
                        <FormControl fullWidth size="small">
                            <InputLabel>Estado General</InputLabel>
                            <Select
                                value={filters.estadoGeneral}
                                label="Estado General"
                                onChange={(e) => setFilters({
                                    ...filters,
                                    estadoGeneral: e.target.value
                                })}
                            >
                                <MenuItem value="">Todos</MenuItem>
                                <MenuItem value="observado">Observado</MenuItem>
                                <MenuItem value="rechazado">Rechazado</MenuItem>
                                <MenuItem value="aprobado">Aprobado</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>

                    {/* Botón Exportar */}
                    <Grid item xs={12}>
                        <Button
                            variant="contained"
                            color="primary"
                            onClick={exportToExcel}
                            fullWidth
                            sx={{ py: 1.5, fontWeight: 'bold' }}
                            startIcon={
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                                    <path d="M8.5 6.5a.5.5 0 0 0-1 0v3.793L6.354 9.146a.5.5 0 1 0-.708.708l2 2a.5.5 0 0 0 .708 0l2-2a.5.5 0 0 0-.708-.708L8.5 10.293V6.5z" />
                                    <path d="M14 14V4.5L9.5 0H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2zM9.5 3A1.5 1.5 0 0 0 11 4.5h2V14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1h5.5v2z" />
                                </svg>
                            }
                        >
                            Exportar a Excel
                        </Button>
                    </Grid>
                </Grid>

                {/* Resultados */}
                <TableContainer component={Paper}>
                    <Table size="small">
                        <TableHead sx={{ backgroundColor: '#f5f5f5' }}>
                            <TableRow>
                                <TableCell sx={{ fontWeight: 'bold' }}>ID</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>Usuario</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>Grupo/Turno</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>Estado</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>Tareas</TableCell>
                                <TableCell sx={{ fontWeight: 'bold' }}>Comentarios</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {filteredRespuestas.length > 0 ? (
                                filteredRespuestas.map((respuesta) => (
                                    <TableRow key={respuesta.id} hover>
                                        <TableCell>{respuesta.id}</TableCell>
                                        <TableCell>
                                            <Typography variant="body2">{respuesta.usuario_nombre_completo}</Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                {respuesta.usuario_username}
                                            </Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="body2">Grupo {respuesta.usuario_grupo}</Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                {respuesta.usuario_turno}
                                            </Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Chip
                                                label={respuesta.estado}
                                                color={
                                                    respuesta.estado === 'aprobado' ? 'success' :
                                                        respuesta.estado === 'observado' ? 'warning' : 'error'
                                                }
                                                size="small"
                                                sx={{ fontWeight: 'bold', mb: 0.5 }}
                                            />
                                            <Typography variant="caption" display="block" color="text.secondary">
                                                {new Date(respuesta.fecha_respuesta).toLocaleDateString()}
                                            </Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Box sx={{ maxHeight: 150, overflow: 'auto' }}>
                                                {respuesta.respuestas_tareas.map((tarea) => (
                                                    <Box key={tarea.id} display="flex" alignItems="center" mb={0.5}>
                                                        {tarea.estado_bueno ? (
                                                            <Check color="success" fontSize="small" />
                                                        ) : (
                                                            <Close color="error" fontSize="small" />
                                                        )}
                                                        <Typography variant="body2" ml={1}>
                                                            Tarea {tarea.tarea}
                                                        </Typography>
                                                    </Box>
                                                ))}
                                            </Box>
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="body2" gutterBottom>
                                                {respuesta.comentario_general || 'Sin comentario general'}
                                            </Typography>
                                            <Box sx={{ maxHeight: 150, overflow: 'auto' }}>
                                                {respuesta.respuestas_tareas
                                                    .filter(t => t.comentario)
                                                    .map((tarea) => (
                                                        <Box key={tarea.id} mb={1}>
                                                            <Typography variant="caption" fontWeight="bold">
                                                                Tarea {tarea.tarea}:
                                                            </Typography>
                                                            <Typography variant="caption" display="block" color="text.secondary">
                                                                {tarea.comentario}
                                                            </Typography>
                                                        </Box>
                                                    ))}
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                                        <Typography color="text.secondary">
                                            No se encontraron resultados con los filtros aplicados
                                        </Typography>
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
            </Paper>
        </Container>
    );
};

export default ChecklistReport;