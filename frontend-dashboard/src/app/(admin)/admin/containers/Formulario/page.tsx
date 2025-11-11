"use client";

import React, { useState, useEffect } from "react";
import {
    Box,
    Button,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    Typography,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    IconButton,
    CircularProgress,
    Alert,
    Chip,
    Checkbox
} from "@mui/material";
import { Visibility, Close } from "@mui/icons-material";
import jsPDF from "jspdf";
import "jspdf-autotable";
import { getRespuestas } from "@/services/RespuestaChecklistService";
import { TareaChecklistService } from "@/services/TareaChecklistService";
import { RevisionChecklistService } from "@/services/RevisionChecklistService";
import { getFormularioForPdfHeaders } from "@/services/Formulario";
import { getSector, getSectores } from "@/services/Sector";


interface RespuestaEnriquecida {
    id: number;
    formulario: number;
    formulario_titulo: string;
    usuario: number;
    usuario_nombre_completo: string;
    usuario_turno: string;
    usuario_grupo: string;
    estado: string;
    fecha_respuesta: string;
    comentario_general: string;
    respuestas_tareas: {
        id: number;
        tarea: number;
        estado_bueno: boolean;
        estado_malo: boolean;
        comentario: string;
    }[];
}

interface TareaInfo {
    id: number;
    descripcion: string;
    titulo: number;
}

interface Titulo {
    id: number;
    nombre: string;
    formulario: number;
}

interface Formulario {
    id: number;
    titulo: string;
    sector: number;
    item: string;
    aspecto_a_verificar: string;
    bueno: string;
    malo: string;
    comentarios: string;
    codigo: string;
    version: string;
}

interface Sector {
    id: number;
    nombre: string;
    descripcion: string;
}

const RespuestasPage = () => {
    const [respuestas, setRespuestas] = useState<RespuestaEnriquecida[]>([]);
    const [tareas, setTareas] = useState<TareaInfo[]>([]);
    const [titulos, setTitulos] = useState<Titulo[]>([]);
    const [formularios, setFormularios] = useState<Formulario[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [respuestaSeleccionada, setRespuestaSeleccionada] = useState<RespuestaEnriquecida | null>(null);
    const [sectores, setSectores] = useState<Sector[]>([]);

    useEffect(() => {
        console.log("Sectores cargados:", sectores); // ← Verifica que los datos lleguen bien
    }, [sectores]);

    useEffect(() => {
        const fetchData = async () => {
            try {
                setLoading(true);

                // Obtener todos los datos necesarios
                const [respuestasData, estructuraCompleta, sectoresData] = await Promise.all([
                    getRespuestas(),
                    TareaChecklistService.getEstructuraCompleta(),
                    getSectores()
                ]);

                // Procesar datos
                const formulariosData = estructuraCompleta.formularios;
                const titulosData = estructuraCompleta.formularios.flatMap(f => f.titulos);
                const tareasData = titulosData.flatMap(t => t.tareas.map(tarea => ({
                    id: tarea.id,
                    descripcion: tarea.descripcion,
                    titulo: t.id
                })));

                // Enriquecer respuestas
                const respuestasEnriquecidas = respuestasData.map(respuesta => {
                    const formulario = formulariosData.find(f => f.id === respuesta.formulario);
                    return {
                        ...respuesta,
                        formulario_titulo: formulario?.titulo || 'Desconocido'
                    };
                });

                setRespuestas(respuestasEnriquecidas);
                setTareas(tareasData);
                setTitulos(titulosData);
                setFormularios(formulariosData);
                setSectores(sectoresData);

            } catch (err) {
                console.error("Error al cargar datos:", err);
                setError("No se pudieron cargar los datos. Intente nuevamente.");
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, []);

    console.log("Todos los sectores:", sectores);
    const handleOpenDialog = (respuesta: RespuestaEnriquecida) => {
        setRespuestaSeleccionada(respuesta);
        setDialogOpen(true);
    };

    const handleCloseDialog = () => {
        setDialogOpen(false);
        setRespuestaSeleccionada(null);
    };

    const generarPDF = async (respuesta: RespuestaEnriquecida) => {
        if (!respuesta) return;
        try {
            const formularioData = await getFormularioForPdfHeaders(respuesta.formulario);
            const revisiones = await RevisionChecklistService.getRevisionsByRespuestaForPdf(respuesta.id);
            const revisionMasReciente = revisiones.length > 0
                ? revisiones.reduce((latest, current) =>
                    new Date(current.fecha_revision) > new Date(latest.fecha_revision) ? current : latest
                )
                : null;
            const doc = new jsPDF("p", "mm", "a4");
            doc.setFontSize(8);
            doc.setFont("helvetica", "normal");

            // Función auxiliar para formatear fecha en el PDF

            const formatDateForPDF = (date: Date) => {
                const day = date.getDate().toString().padStart(2, '0');
                const month = (date.getMonth() + 1).toString().padStart(2, '0');
                const year = date.getFullYear();
                return `${day}/${month}/${year}`;
            };

            const formatTimeForPDF = (date: Date) => {
                const hours = date.getHours().toString().padStart(2, '0');
                const minutes = date.getMinutes().toString().padStart(2, '0');
                return `${hours}:${minutes}`;
            };

            // ENCABEZADO CON IMAGEN
            const recuadroAncho = 25;
            const recuadroAlto = 15;
            const tituloX = 15;
            const tituloY = 15;

            doc.setDrawColor(0, 0, 0);
            doc.setLineWidth(0.2);
            doc.rect(tituloX, tituloY, 180, recuadroAlto);

            // Logo
            doc.rect(tituloX, tituloY, recuadroAncho, recuadroAlto);
            const imagenURL = "/assets/img/logo.png";
            doc.addImage(imagenURL, "PNG", tituloX + 2, tituloY + 2, recuadroAncho - 4, recuadroAlto - 4);

            // Título del formulario
            const nombreFormulario = respuesta.formulario_titulo || "Error no existe formulario";
            doc.setFontSize(10);
            doc.setFont("helvetica", "bold");
            const tituloFormularioX = tituloX + recuadroAncho + (180 - 2 * recuadroAncho) / 2;
            const tituloFormularioY = tituloY + recuadroAlto / 2 + 2;
            doc.text(nombreFormulario, tituloFormularioX, tituloFormularioY, { align: "center" });

            // Versión
            // --- Cuadro de versión mejorado ---
            const cuadroVersionAncho = 30;  // Ancho aumentado para mejor visualización
            const cuadroVersionAlto = 15;   // Alto suficiente para los 3 elementos
            const cuadroVersionX = tituloX + 180 - cuadroVersionAncho;
            const cuadroVersionY = tituloY;

            // 1. Fondo gris con borde
            doc.setFillColor(220, 220, 220); // Gris claro (#DCDCDC)
            doc.setDrawColor(0, 0, 0);       // Borde negro
            doc.rect(cuadroVersionX, cuadroVersionY, cuadroVersionAncho, cuadroVersionAlto, 'FD'); // 'FD' = Fill + Draw

            // 2. Texto "Versión" (parte superior)
            doc.setFontSize(7);
            doc.setFont("helvetica", "normal");
            doc.text(
                `${formularioData.codigo}`,
                cuadroVersionX + cuadroVersionAncho / 2,
                cuadroVersionY + 4,
                { align: "center" }
            );

            // 3. Texto "Código" (parte media)
            doc.text(
                `Revision: ${formularioData.version}`,
                cuadroVersionX + cuadroVersionAncho / 2,
                cuadroVersionY + 8,
                { align: "center" }
            );

            // 4. Línea divisoria
            doc.setLineWidth(0.3);
            doc.line(
                cuadroVersionX + 0,
                cuadroVersionY + 9,
                cuadroVersionX + cuadroVersionAncho - 0,
                cuadroVersionY + 9
            );

            // 5. Texto "INTERNA" (parte inferior)
            doc.setFontSize(7);
            doc.setFont("helvetica", "bold");
            doc.text(
                "INTERNA",
                cuadroVersionX + cuadroVersionAncho / 2,
                cuadroVersionY + 14,
                { align: "center" }
            );

            // INFORMACIÓN DEL USUARIO
            const tablaInfoY = tituloY + recuadroAlto + 2;
            const tablaAncho = 180;
            const filaAlto = 6;

            doc.setDrawColor(0, 0, 0);
            doc.setLineWidth(0.2);
            doc.rect(tituloX, tablaInfoY, tablaAncho, filaAlto * 3);

            // Líneas divisorias
            doc.line(tituloX, tablaInfoY + filaAlto, tituloX + tablaAncho, tablaInfoY + filaAlto);
            doc.line(tituloX, tablaInfoY + filaAlto * 2, tituloX + tablaAncho, tablaInfoY + filaAlto * 2);

            // Formatear fecha con funciones nativas
            const fechaRespuesta = new Date(respuesta.fecha_respuesta);
            const fechaFormateada = formatDateForPDF(fechaRespuesta);
            const horaFormateada = formatTimeForPDF(fechaRespuesta);


            // Datos del usuario
            doc.text(`Fecha: ${fechaFormateada}`, tituloX + 2, tablaInfoY + filaAlto - 1);
            doc.text(`Hora: ${horaFormateada}`, tituloX + tablaAncho * 0.4 + 2, tablaInfoY + filaAlto - 1);
            doc.text(`Turno: ${respuesta.usuario_turno || "N/A"}`, tituloX + tablaAncho * 0.7 + 2, tablaInfoY + filaAlto - 1);

            doc.text(`Realizado por: ${respuesta.usuario_nombre_completo || "N/A"}`, tituloX + 2, tablaInfoY + filaAlto * 2 - 1);
            doc.text(`Firma: ${respuesta.usuario_username || "N/A"}`, tituloX + tablaAncho * 0.4 + 2, tablaInfoY + filaAlto * 2 - 1);

            const formulario = formularios.find(f => f.id === respuesta.formulario);
            const sectorEncontrado = sectores.find(s => s.id === formulario?.sector);
            const nombreSector = sectorEncontrado?.nombre || "210";
            doc.text(`Área: ${nombreSector}`, tituloX + tablaAncho * 0.7 + 2, tablaInfoY + filaAlto * 2 - 1);
            doc.text(`Grupo: ${respuesta.usuario_grupo || "N/A"}`, tituloX + 2, tablaInfoY + filaAlto * 3 - 1);

            // -------------------------
            // TABLA DE TAREAS (VERSIÓN COMPACTA)
            // -------------------------
            const startY = tablaInfoY + filaAlto * 3 + 2;

            // 1. Agrupar tareas por título
            const tareasAgrupadas = respuesta.respuestas_tareas.reduce((acc, rt) => {
                const tareaInfo = tareas.find(t => t.id === rt.tarea);
                if (!tareaInfo) return acc;

                const titulo = titulos.find(t => t.id === tareaInfo.titulo);
                if (!titulo) return acc;

                if (!acc[titulo.id]) {
                    acc[titulo.id] = {
                        nombre: titulo.nombre,
                        tareas: []
                    };
                }

                acc[titulo.id].tareas.push({
                    ...tareaInfo,
                    si: rt.estado_bueno,
                    no: rt.estado_malo,
                    observaciones: rt.comentario
                });

                return acc;
            }, {} as Record<number, { nombre: string; tareas: any[] }>);

            // 2. Configurar headers compactos

            const headers = [
                [
                    {
                        content: formularioData.item,
                        rowSpan: 2,
                        styles: {
                            halign: 'center',
                            valign: 'middle',
                            fontSize: 6
                        }
                    },
                    {
                        content: formularioData.aspecto_a_verificar,
                        rowSpan: 2,
                        styles: {
                            halign: 'center',
                            valign: 'middle',
                            fontSize: 6
                        }
                    },
                    {
                        content: "Estado",
                        colSpan: 2,
                        styles: {
                            halign: 'center',
                            valign: 'middle',
                            fontSize: 6
                        }
                    },
                    {
                        content: formularioData.comentarios,
                        rowSpan: 2,
                        styles: {
                            halign: 'center',
                            valign: 'middle',
                            fontSize: 6
                        }
                    }
                ],
                [
                    {
                        content: formularioData.bueno,
                        styles: {
                            halign: 'center',
                            valign: 'middle',
                            fontSize: 6
                        }
                    },
                    {
                        content: formularioData.malo,
                        styles: {
                            halign: 'center',
                            valign: 'middle',
                            fontSize: 6
                        }
                    }
                ]
            ];
            // 3. Preparar los datos en versión compacta
            const body = Object.values(tareasAgrupadas).flatMap(grupo => {
                return grupo.tareas.map((tarea, index) => {
                    const rowData = [
                        index === 0 ? {
                            content: grupo.nombre,
                            rowSpan: grupo.tareas.length,
                            styles: {
                                halign: 'center',
                                valign: 'middle',
                                fontStyle: 'bold',
                                fontSize: 4.5,
                                textColor: "#000"
                            }
                        } : null,
                        {
                            content: tarea.descripcion,
                            styles: {
                                fontSize: 6
                            }
                        },
                        {
                            content: tarea.si ? "X" : "",
                            styles: {
                                halign: "center",
                                valign: "middle",
                                fontSize: 6
                            }
                        },
                        {
                            content: tarea.no ? "X" : "",
                            styles: {
                                halign: "center",
                                valign: "middle",
                                fontSize: 6
                            }
                        },
                        {
                            content: tarea.observaciones || "",
                            styles: {
                                fontSize: 6
                            }
                        }
                    ];

                    return rowData.filter(item => item !== null);
                });
            });

            // 4. Generar la tabla compacta
            (doc as any).autoTable({
                head: headers,
                body: body,
                startY: startY,
                theme: "grid",
                margin: { left: 15, right: 15 },
                tableWidth: "auto",
                styles: {
                    fontSize: 6,
                    cellPadding: 1.5,
                    valign: "middle",
                    lineWidth: 0.1,
                    lineColor: [200, 200, 200]
                },
                headStyles: {
                    fillColor: "#1E293B",
                    textColor: "#FFFFFF",
                    fontStyle: "bold",
                    fontSize: 6,
                    lineWidth: 0.1
                },
                columnStyles: {
                    0: { cellWidth: 20, halign: "center" },
                    1: { cellWidth: "auto", halign: "left" },
                    2: { cellWidth: 8, halign: "center" },
                    3: { cellWidth: 8, halign: "center" },
                    4: { cellWidth: 45, halign: "left" }
                },
                didParseCell: (data: any) => {
                    if (data.column.index === 0 && data.row.index > 0) {
                        data.cell = { raw: "", rowSpan: 1 };
                    }

                    if ([2, 3].includes(data.column.index) && data.cell.raw === "X") {
                        data.cell.styles = data.cell.styles || {};
                        data.cell.styles.fontStyle = "bold";
                    }
                }
            });

            // -------------------------
            // TABLA FINAL INTEGRADA
            // -------------------------
            const finalY = (doc as any).autoTable.previous.finalY;
            const pageWidth = doc.internal.pageSize.width;
            const marginLeft = tituloX;
            const marginRight = pageWidth - marginLeft - 180;

            // Crear tabla final con comentario general
            (doc as any).autoTable({
                body: [
                    [
                        {
                            content: `Otras observaciones: ${respuesta.comentario_general || "Ninguna"}`,
                            colSpan: 5,
                            styles: {
                                fontSize: 6,
                                fillColor: [255, 255, 255],
                                textColor: [0, 0, 0],
                                fontStyle: 'normal',
                                halign: 'left',
                                valign: 'middle',
                                lineWidth: 0.1
                            }
                        }
                    ]
                ],
                startY: finalY,
                margin: { left: marginLeft, right: marginRight },
                tableWidth: pageWidth - marginLeft - marginRight,
                styles: {
                    lineColor: [0, 0, 0],
                    lineWidth: 0.1
                },
                columnStyles: {
                    0: { cellWidth: (pageWidth - marginLeft - marginRight) / 5 },
                    1: { cellWidth: (pageWidth - marginLeft - marginRight) / 5 },
                    2: { cellWidth: (pageWidth - marginLeft - marginRight) / 5 },
                    3: { cellWidth: (pageWidth - marginLeft - marginRight) / 5 },
                    4: { cellWidth: (pageWidth - marginLeft - marginRight) / 5 }
                },
                theme: 'grid',
                showHead: 'never'
            });
            if (revisionMasReciente) {
                // Formatear fecha de revisión
                const fechaRevision = new Date(revisionMasReciente.fecha_revision);
                const fechaRevFormateada = formatDateForPDF(fechaRevision);
                const horaRevFormateada = formatTimeForPDF(fechaRevision);

                // Tabla compacta en una sola fila
                (doc as any).autoTable({
                    body: [
                        [
                            `Revisado por: ${revisionMasReciente.usuario_nombre_completo}`,
                            `Estado: ${revisionMasReciente.estado.toUpperCase()}`,
                            `Fecha: ${fechaRevFormateada} ${horaRevFormateada}`,
                            `Obs: ${revisionMasReciente.observaciones}`
                        ]
                    ],
                    startY: finalY + 10, // 1 cm de separación (aproximadamente 10 unidades)
                    margin: { left: 15, right: 15 },
                    tableWidth: 'auto',
                    styles: {
                        fontSize: 6, // Tamaño más pequeño para caber todo
                        cellPadding: 1, // Menos padding
                        lineWidth: 0.1,
                        lineColor: [0, 0, 0],
                        textColor: [0, 0, 0],
                        fontStyle: 'normal'
                    },
                    columnStyles: {
                        0: { fontStyle: 'bold', cellWidth: 'auto' },
                        1: {
                            fontStyle: 'bold',
                            textColor: revisionMasReciente.estado === "revisado" ? "#15803d" :
                                revisionMasReciente.estado === "observado" ? "#b91c1c" : "#000000"
                        },
                        2: { fontStyle: 'bold', cellWidth: 'auto' },
                        3: { fontStyle: 'bold', cellWidth: 'auto' }
                    },
                    theme: 'grid',
                    showHead: 'never'
                });
            } else {
                // Mensaje cuando no hay datos
                (doc as any).autoTable({
                    body: [
                        [
                            {
                                content: "REVISIÓN: No se encontraron datos",
                                styles: {
                                    fontSize: 7,
                                    fontStyle: 'italic',
                                    textColor: "#666666",
                                    halign: 'center'
                                }
                            }
                        ]
                    ],
                    startY: finalY + 10, // 1 cm de separación
                    margin: { left: 15, right: 15 },
                    tableWidth: 180,
                    theme: 'plain'
                });
            }

            // Guardar el PDF
            const nombreArchivo = `checklist_${respuesta.formulario_titulo}_${respuesta.usuario_nombre_completo}_${fechaFormateada.replace(/\//g, '-')}.pdf`;
            doc.save(nombreArchivo);
        } catch (error) {
            console.error("Error al generar PDF:", error);
            // Puedes mostrar un mensaje de error al usuario si lo deseas
        }
    };

    const formatDate = (dateString: string): string => {
        try {
            const date = new Date(dateString);

            // Validar que la fecha sea válida
            if (isNaN(date.getTime())) {
                return dateString; // Devuelve el string original si la fecha es inválida
            }

            const day = date.getDate().toString().padStart(2, '0');
            const month = (date.getMonth() + 1).toString().padStart(2, '0');
            const year = date.getFullYear();
            const hours = date.getHours().toString().padStart(2, '0');
            const minutes = date.getMinutes().toString().padStart(2, '0');

            return `${day}/${month}/${year} ${hours}:${minutes}`;
        } catch (error) {
            console.error("Error al formatear fecha:", error);
            return dateString; // Devuelve el string original si hay error
        }
    };


    return (
        <Box sx={{ p: 3 }}>
            <Typography variant="h4" sx={{ mb: 3 }}>
                Respuestas de Checklist
            </Typography>

            {loading && (
                <Box display="flex" justifyContent="center" alignItems="center" minHeight="200px">
                    <CircularProgress />
                </Box>
            )}

            {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                    {error}
                </Alert>
            )}

            {!loading && !error && (
                <>
                    <TableContainer component={Paper}>
                        <Table>
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Formulario</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Usuario</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Turno</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Grupo</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Fecha</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Estado</TableCell>
                                    <TableCell sx={{ fontWeight: 'bold' }}>Acciones</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {respuestas.map((respuesta) => (
                                    <TableRow key={respuesta.id}>
                                        <TableCell>{respuesta.formulario_titulo}</TableCell>
                                        <TableCell>{respuesta.usuario_nombre_completo}</TableCell>
                                        <TableCell>{respuesta.usuario_turno}</TableCell>
                                        <TableCell>{respuesta.usuario_grupo}</TableCell>
                                        <TableCell>{formatDate(respuesta.fecha_respuesta)}</TableCell>
                                        <TableCell>
                                            <Chip
                                                label={respuesta.estado}
                                                color={
                                                    respuesta.estado === 'aprobado' ? 'success' :
                                                        respuesta.estado === 'observado' ? 'warning' : 'default'
                                                }
                                                size="small"
                                            />
                                        </TableCell>
                                        <TableCell>
                                            <Button
                                                variant="outlined"
                                                startIcon={<Visibility />}
                                                onClick={() => handleOpenDialog(respuesta)}
                                            >
                                                Ver Detalle
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>

                    {/* Diálogo de detalle */}
                    <Dialog
                        open={dialogOpen}
                        onClose={handleCloseDialog}
                        maxWidth="md"
                        fullWidth
                    >
                        <DialogTitle>
                            <Box display="flex" justifyContent="space-between" alignItems="center">
                                <Typography variant="h6">
                                    Detalle de Respuesta - {respuestaSeleccionada?.formulario_titulo}
                                </Typography>
                                <IconButton onClick={handleCloseDialog}>
                                    <Close />
                                </IconButton>
                            </Box>
                        </DialogTitle>

                        <DialogContent dividers>
                            {respuestaSeleccionada && (
                                <>
                                    <Box mb={3}>
                                        <Typography variant="subtitle1" gutterBottom>
                                            <strong>Usuario:</strong> {respuestaSeleccionada.usuario_nombre_completo}
                                        </Typography>
                                        <Typography variant="subtitle1" gutterBottom>
                                            <strong>Turno:</strong> {respuestaSeleccionada.usuario_turno} - <strong>Grupo:</strong> {respuestaSeleccionada.usuario_grupo}
                                        </Typography>
                                        <Typography variant="subtitle1" gutterBottom>
                                            <strong>Fecha:</strong> {formatDate(respuestaSeleccionada.fecha_respuesta)}
                                        </Typography>
                                        <Typography variant="subtitle1" gutterBottom>
                                            <strong>Estado:</strong> {respuestaSeleccionada.estado}
                                        </Typography>
                                        <Typography variant="subtitle1" gutterBottom>
                                            <strong>Comentario general:</strong> {respuestaSeleccionada.comentario_general || 'Ninguno'}
                                        </Typography>
                                    </Box>

                                    <Typography variant="h6" gutterBottom>
                                        Tareas:
                                    </Typography>

                                    <TableContainer component={Paper}>
                                        <Table size="small">
                                            <TableHead>
                                                <TableRow>
                                                    <TableCell><strong>Título</strong></TableCell>
                                                    <TableCell><strong>Tarea</strong></TableCell>
                                                    <TableCell><strong>✓</strong></TableCell>
                                                    <TableCell><strong>✗</strong></TableCell>
                                                    <TableCell><strong>Comentario</strong></TableCell>
                                                </TableRow>
                                            </TableHead>
                                            <TableBody>
                                                {respuestaSeleccionada.respuestas_tareas.map(rt => {
                                                    const tarea = tareas.find(t => t.id === rt.tarea);
                                                    const titulo = titulos.find(t => t.id === tarea?.titulo);

                                                    return (
                                                        <TableRow key={rt.id}>
                                                            <TableCell>{titulo?.nombre || 'Desconocido'}</TableCell>
                                                            <TableCell>{tarea?.descripcion || 'Tarea no encontrada'}</TableCell>
                                                            <TableCell>
                                                                <Checkbox checked={rt.estado_bueno} disabled />
                                                            </TableCell>
                                                            <TableCell>
                                                                <Checkbox checked={rt.estado_malo} disabled />
                                                            </TableCell>
                                                            <TableCell>{rt.comentario || 'Ninguno'}</TableCell>
                                                        </TableRow>
                                                    );
                                                })}
                                            </TableBody>
                                        </Table>
                                    </TableContainer>
                                </>
                            )}
                        </DialogContent>

                        <DialogActions>
                            <Button onClick={handleCloseDialog}>Cerrar</Button>
                            <Button
                                variant="contained"
                                color="primary"
                                onClick={() => {
                                    if (respuestaSeleccionada) {
                                        generarPDF(respuestaSeleccionada).catch(error => {
                                            console.error("Error al generar PDF:", error);
                                        });
                                    }
                                }}
                            >
                                Generar PDF
                            </Button>
                        </DialogActions>
                    </Dialog>
                </>
            )}
        </Box>
    );
};

export default RespuestasPage;