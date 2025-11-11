'use client';

import { MenuItem, Select, SelectChangeEvent } from '@mui/material';
import { useState } from 'react';

export type Estado = 'pendiente' | 'observado' | 'aprobado' | 'rechazado';

export const estadosConfig = {
    pendiente: { color: 'warning', label: 'Pendiente' },
    observado: { color: 'info', label: 'Observado' },
    aprobado: { color: 'success', label: 'Aprobado' },
    rechazado: { color: 'error', label: 'Rechazado' },
} as const;

export function SelectorEstado({
    value,
    onChange,
    disabled = false,
}: {
    value: Estado;
    onChange: (newEstado: Estado) => void;
    disabled?: boolean;
}) {
    const [internalValue, setInternalValue] = useState<Estado>(value);

    const handleChange = (event: SelectChangeEvent<Estado>) => {
        const newValue = event.target.value as Estado;
        setInternalValue(newValue);
        onChange(newValue);
    };

    return (
        <Select
            value={internalValue}
            onChange={handleChange}
            disabled={disabled}
            size="small"
            sx={{
                minWidth: 120,
                '& .MuiSelect-select': {
                    color: theme => theme.palette[estadosConfig[internalValue].color].main,
                    fontWeight: 'medium',
                },
            }}
        >
            {Object.entries(estadosConfig).map(([key, config]) => (
                <MenuItem
                    key={key}
                    value={key}
                    sx={{ color: `${config.color}.main` }}
                >
                    {config.label}
                </MenuItem>
            ))}
        </Select>
    );
}