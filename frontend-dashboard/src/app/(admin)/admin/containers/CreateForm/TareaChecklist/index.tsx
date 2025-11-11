import React, { useState, useEffect } from 'react';
import {
    Box, TextField, Button, Table, TableBody, TableCell, TableContainer,
    TableHead, TableRow, Paper, IconButton, Typography, Dialog,
    DialogTitle, DialogContent, DialogActions, FormControl, InputLabel,
    Select, MenuItem, CircularProgress, Accordion, AccordionSummary,
    AccordionDetails, Chip, InputAdornment,
    Card
} from '@mui/material';
import { Edit, Delete, Add, ExpandMore, Search } from '@mui/icons-material';
import { TareaChecklist } from '@/models/TareaChecklistModel';
import { TareaChecklistService } from '@/services/TareaChecklistService';
import { getFormularios } from '@/services/Formulario';

const items = [
    { id: 'panel1', title: 'Panel 1', content: 'Contenido 1' },
    { id: 'panel2', title: 'Panel 2', content: 'Contenido 2' },
];

const TareaChecklistCRUD = () => {
    // Estados principales
    const [estructura, setEstructura] = useState<any>(null);
    const [formularios, setFormularios] = useState<any[]>([]);
    const [formularioFiltro, setFormularioFiltro] = useState<number | null>(null);
    const [tituloSeleccionado, setTituloSeleccionado] = useState<number | null>(null);
    const [descripcion, setDescripcion] = useState('');
    const [tareaEditando, setTareaEditando] = useState<TareaChecklist | null>(null);
    const [dialogoAbierto, setDialogoAbierto] = useState(false);
    const [confirmacionAbierta, setConfirmacionAbierta] = useState(false);
    const [idAEliminar, setIdAEliminar] = useState<number | null>(null);
    const [cargando, setCargando] = useState(false);
    const [busqueda, setBusqueda] = useState('');
    const [expanded, setExpanded] = useState<string | false>(false);

    // Cargar datos iniciales
    useEffect(() => {
        const cargarDatos = async () => {
            setCargando(true);
            try {
                const [formData, estructuraData] = await Promise.all([
                    getFormularios(),
                    TareaChecklistService.getEstructuraCompleta()
                ]);
                setFormularios(formData);
                setEstructura(estructuraData);
            } catch (error) {
                console.error("Error al cargar datos:", error);
            } finally {
                setCargando(false);
            }
        };
        cargarDatos();
    }, []);

    const handleChange = (panel: string) => (event: React.SyntheticEvent, isExpanded: boolean) => {
        setExpanded(isExpanded ? panel : false);
    };
    // Filtrar títulos según búsqueda y formulario seleccionado
    const titulosFiltrados = estructura?.formularios
        .filter((form: any) => formularioFiltro ? form.id === formularioFiltro : true)
        .flatMap((form: any) =>
            form.titulos.filter((tit: any) =>
                tit.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
                form.titulo.toLowerCase().includes(busqueda.toLowerCase())
            )
        ) || [];

    // Handlers
    const handleCrearTarea = async () => {
        if (!descripcion.trim() || !tituloSeleccionado) {
            alert("La descripción y el título son obligatorios");
            return;
        }

        try {
            const nuevaTarea = new TareaChecklist(0, descripcion, tituloSeleccionado);
            const tareaCreada = await TareaChecklistService.create(nuevaTarea);

            setEstructura((prev: any) => ({
                formularios: prev.formularios.map((form: any) => ({
                    ...form,
                    titulos: form.titulos.map((tit: any) => ({
                        ...tit,
                        tareas: tit.id === tituloSeleccionado
                            ? [...tit.tareas, tareaCreada]
                            : tit.tareas
                    }))
                }))
            }));

            setDescripcion('');
        } catch (error) {
            console.error("Error al crear tarea:", error);
            alert(`Error: ${error instanceof Error ? error.message : 'Ocurrió un error'}`);
        }
    };

    const handleEditarTarea = async () => {
        if (!tareaEditando?.descripcion.trim()) {
            alert("La descripción es obligatoria");
            return;
        }

        try {
            const tareaActualizada = await TareaChecklistService.update(
                tareaEditando.id,
                tareaEditando
            );

            setEstructura((prev: any) => ({
                formularios: prev.formularios.map((form: any) => ({
                    ...form,
                    titulos: form.titulos.map((tit: any) => ({
                        ...tit,
                        tareas: tit.tareas.map((t: any) =>
                            t.id === tareaActualizada.id ? tareaActualizada : t
                        )
                    }))
                }))
            }));

            setDialogoAbierto(false);
        } catch (error) {
            console.error("Error al editar tarea:", error);
            alert(`Error: ${error instanceof Error ? error.message : 'Ocurrió un error'}`);
        }
    };

    const handleEliminarTarea = async () => {
        if (idAEliminar === null) return;

        try {
            await TareaChecklistService.delete(idAEliminar);

            setEstructura((prev: any) => ({
                formularios: prev.formularios.map((form: any) => ({
                    ...form,
                    titulos: form.titulos.map((tit: any) => ({
                        ...tit,
                        tareas: tit.tareas.filter((t: any) => t.id !== idAEliminar)
                    }))
                }))
            }));

            setConfirmacionAbierta(false);
        } catch (error) {
            console.error("Error al eliminar tarea:", error);
            alert(`Error: ${error instanceof Error ? error.message : 'Ocurrió un error'}`);
        }
    };

    return (
        <Box>
            <Typography variant="h4" gutterBottom sx={{ mb: 3, fontWeight: 'bold' }}>
                Gestión de Checklist
            </Typography>

            {/* Filtros superiores */}
            <Box sx={{
                display: 'flex',
                gap: 2,
                mb: 3,
                flexWrap: 'wrap'
            }}>
                {/* Filtro por formulario */}
                <FormControl sx={{ minWidth: 400 }}>
                    <InputLabel>Filtrar por formulario</InputLabel>
                    <Select
                        value={formularioFiltro || ''}
                        onChange={(e) => setFormularioFiltro(Number(e.target.value))}
                        label="Filtrar por formulario"
                    >
                        <MenuItem value="">
                            <em>Todos los formularios</em>
                        </MenuItem>
                        {formularios.map((formulario) => (
                            <MenuItem key={formulario.id} value={formulario.id}>
                                {formulario.titulo}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>

                {/* Barra de búsqueda */}
                <TextField
                    sx={{ flexGrow: 1, }}
                    variant="outlined"
                    placeholder="Buscar títulos..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    InputProps={{
                        startAdornment: (
                            <InputAdornment position="start">
                                <Search color="action" />
                            </InputAdornment>
                        )
                    }}
                />
            </Box>

            {/* Formulario para crear tarea */}
            <Box >
                <Typography variant="h6" sx={{ mb: 2 }}>
                    Agregar Nueva Tarea
                </Typography>

                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                    {/* Selector de formulario para creación */}
                    <FormControl sx={{ minWidth: 400 }}>
                        <InputLabel>Formulario</InputLabel>
                        <Select
                            value={formularioFiltro || ''}
                            onChange={(e) => {
                                setFormularioFiltro(Number(e.target.value));
                                setTituloSeleccionado(null); // Resetear título al cambiar formulario
                            }}
                            label="Formulario"
                        >
                            <MenuItem value="">
                                <em>Seleccione un formulario</em>
                            </MenuItem>
                            {formularios.map((formulario) => (
                                <MenuItem key={formulario.id} value={formulario.id}>
                                    {formulario.titulo}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>

                    {/* Selector de título con filtrado */}
                    <FormControl sx={{ minWidth: 200 }}>
                        <InputLabel>Título *</InputLabel>
                        <Select
                            value={tituloSeleccionado || ''}
                            onChange={(e) => setTituloSeleccionado(Number(e.target.value))}
                            label="Título *"
                            disabled={!formularioFiltro}
                        >
                            <MenuItem value="">
                                <em>{formularioFiltro ? 'Seleccione un título' : 'Primero seleccione un formulario'}</em>
                            </MenuItem>
                            {estructura?.formularios
                                .find(f => f.id === formularioFiltro)
                                ?.titulos.map(titulo => (
                                    <MenuItem key={titulo.id} value={titulo.id}>
                                        {titulo.nombre}
                                    </MenuItem>
                                ))}
                        </Select>
                    </FormControl>

                    <TextField
                        sx={{ flexGrow: 1 }}
                        label="Descripción *"
                        value={descripcion}
                        onChange={(e) => setDescripcion(e.target.value)}
                    />

                    <Button
                        variant="contained"
                        startIcon={<Add />}
                        onClick={handleCrearTarea}
                        disabled={!descripcion.trim() || !tituloSeleccionado}
                    >
                        Agregar
                    </Button>
                </Box>
            </Box>

            {/* Contenido principal */}
            {cargando ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
                    <CircularProgress />
                </Box>
            ) : (
                <Box sx={{ maxHeight: 'calc(100vh - 320px)', overflowY: 'auto', mt: 5 }}>
                    {busqueda || formularioFiltro ? (
                        // Vista de búsqueda/filtrada
                        titulosFiltrados.length > 0 ? (
                            titulosFiltrados.map((titulo: any) => {
                                const formularioPadre = estructura.formularios.find(
                                    (f: any) => f.titulos.some((t: any) => t.id === titulo.id)
                                );
                                return (
                                    <Accordion key={titulo.id} sx={{ mb: 2 }}>
                                        <AccordionSummary expandIcon={<ExpandMore />}>
                                            <Typography sx={{ fontWeight: 'bold' }}>
                                                {formularioPadre?.titulo} → {titulo.nombre}
                                            </Typography>
                                        </AccordionSummary>
                                        <AccordionDetails>
                                            <TableContainer component={Paper}>
                                                <Table>
                                                    <TableHead>
                                                        <TableRow>
                                                            <TableCell sx={{ fontWeight: 'bold' }}>Descripción</TableCell>
                                                            <TableCell sx={{ fontWeight: 'bold', width: '120px' }}>Acciones</TableCell>
                                                        </TableRow>
                                                    </TableHead>
                                                    <TableBody>
                                                        {titulo.tareas.length === 0 ? (
                                                            <TableRow>
                                                                <TableCell colSpan={2} align="center">
                                                                    No hay tareas
                                                                </TableCell>
                                                            </TableRow>
                                                        ) : (
                                                            titulo.tareas.map((tarea: any) => (
                                                                <TableRow key={tarea.id}>
                                                                    <TableCell>{tarea.descripcion}</TableCell>
                                                                    <TableCell>
                                                                        <IconButton
                                                                            onClick={() => {
                                                                                setTareaEditando(tarea);
                                                                                setDialogoAbierto(true);
                                                                            }}
                                                                        >
                                                                            <Edit />
                                                                        </IconButton>
                                                                        <IconButton
                                                                            onClick={() => {
                                                                                setIdAEliminar(tarea.id);
                                                                                setConfirmacionAbierta(true);
                                                                            }}
                                                                        >
                                                                            <Delete />
                                                                        </IconButton>
                                                                    </TableCell>
                                                                </TableRow>
                                                            ))
                                                        )}
                                                    </TableBody>
                                                </Table>
                                            </TableContainer>
                                        </AccordionDetails>
                                    </Accordion>
                                );
                            })
                        ) : (
                            <Box >
                                <Typography>No se encontraron resultados</Typography>
                            </Box>
                        )
                    ) : (
                        // Vista completa jerárquica
                        estructura?.formularios.map((formulario: any) => (
                            formulario.titulos.length > 0 && (
                                <Accordion component={Card} variant='outlined' key={formulario.id} expanded={true}>
                                    <AccordionSummary expandIcon={<ExpandMore />}>
                                        <Typography sx={{
                                            fontWeight: 'bold',

                                            fontSize: '1.1rem'
                                        }}>
                                            {formulario.titulo}
                                        </Typography>
                                    </AccordionSummary>
                                    <AccordionDetails>
                                        {formulario.titulos.map((titulo: any) => (
                                            <Accordion
                                                component={Card} variant='outlined'
                                                key={titulo.id}
                                            >
                                                <AccordionSummary expandIcon={<ExpandMore />}>
                                                    <Box sx={{
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        width: '100%'
                                                    }}>
                                                        <Typography sx={{
                                                            fontWeight: 'medium',
                                                            color: '#334155'
                                                        }}>
                                                            {titulo.nombre}
                                                        </Typography>
                                                        <Chip
                                                            label={`${titulo.tareas.length} tareas`}
                                                            size="small"
                                                            sx={{ ml: 2 }}
                                                        />
                                                    </Box>
                                                </AccordionSummary>
                                                <AccordionDetails>
                                                    <TableContainer component={Paper}>
                                                        <Table>
                                                            <TableHead>
                                                                <TableRow sx={{}}>
                                                                    <TableCell sx={{ fontWeight: 'bold' }}>Descripción</TableCell>
                                                                    <TableCell sx={{ fontWeight: 'bold', width: '120px' }}>Acciones</TableCell>
                                                                </TableRow>
                                                            </TableHead>
                                                            <TableBody>
                                                                {titulo.tareas.length === 0 ? (
                                                                    <TableRow>
                                                                        <TableCell colSpan={2} align="center">
                                                                            No hay tareas registradas
                                                                        </TableCell>
                                                                    </TableRow>
                                                                ) : (
                                                                    titulo.tareas.map((tarea: any) => (
                                                                        <TableRow key={tarea.id}>
                                                                            <TableCell>{tarea.descripcion}</TableCell>
                                                                            <TableCell>
                                                                                <IconButton
                                                                                    onClick={() => {
                                                                                        setTareaEditando(tarea);
                                                                                        setDialogoAbierto(true);
                                                                                    }}
                                                                                >
                                                                                    <Edit />
                                                                                </IconButton>
                                                                                <IconButton
                                                                                    onClick={() => {
                                                                                        setIdAEliminar(tarea.id);
                                                                                        setConfirmacionAbierta(true);
                                                                                    }}
                                                                                >
                                                                                    <Delete />
                                                                                </IconButton>
                                                                            </TableCell>
                                                                        </TableRow>
                                                                    ))
                                                                )}
                                                            </TableBody>
                                                        </Table>
                                                    </TableContainer>
                                                </AccordionDetails>
                                            </Accordion>
                                        ))}
                                    </AccordionDetails>
                                </Accordion>
                            )
                        ))
                    )}
                </Box>
            )}

            {/* Diálogo de edición */}
            <Dialog open={dialogoAbierto} onClose={() => setDialogoAbierto(false)} fullWidth maxWidth="sm">
                <DialogTitle>Editar Tarea</DialogTitle>
                <DialogContent>
                    {tareaEditando && (
                        <>
                            <Typography variant="subtitle2" gutterBottom>
                                Formulario: {
                                    estructura?.formularios.find(f =>
                                        f.titulos.some(t => t.id === tareaEditando.tituloId)
                                    )?.titulo
                                }
                            </Typography>
                            <Typography variant="subtitle1" gutterBottom sx={{ mb: 3 }}>
                                Título: {
                                    estructura?.formularios
                                        .flatMap(f => f.titulos)
                                        .find(t => t.id === tareaEditando.tituloId)?.nombre
                                }
                            </Typography>
                            <TextField
                                fullWidth
                                label="Descripción *"
                                value={tareaEditando.descripcion}
                                onChange={(e) => setTareaEditando({
                                    ...tareaEditando,
                                    descripcion: e.target.value
                                })}
                                variant="outlined"
                            />
                        </>
                    )}
                </DialogContent>
                <DialogActions>
                    <Button variant="outlined" onClick={() => setDialogoAbierto(false)}>Cancelar</Button>
                    <Button
                        onClick={handleEditarTarea}
                        variant="contained"
                        disabled={!tareaEditando?.descripcion.trim()}
                    >
                        Guardar
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Diálogo de confirmación */}
            <Dialog open={confirmacionAbierta} onClose={() => setConfirmacionAbierta(false)}>
                <DialogTitle>Confirmar Eliminación</DialogTitle>
                <DialogContent>
                    ¿Está seguro que desea eliminar esta tarea permanentemente?
                </DialogContent>
                <DialogActions>
                    <Button variant="outlined" onClick={() => setConfirmacionAbierta(false)}>Cancelar</Button>
                    <Button
                        onClick={handleEliminarTarea}
                        variant="contained"
                        color="error"
                    >
                        Eliminar
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default TareaChecklistCRUD;