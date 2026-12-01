import { useCallback, useEffect, useState } from 'react';
import type { ParteGeonumerico } from './types';

// Registro de la recepción del día por códigos QR.
// Se guarda en el aparato: sobrevive a cerrar la ventana y a recargar la app.

const CLAVE = 'partePersonalRecepcion';

interface Guardado {
  dia: string; // se reinicia al cambiar de día
  pendientes: ParteGeonumerico[];
  aprobadas: string[];
  rechazadas: string[];
}

const hoy = () => new Date().toDateString();
const vacio = (): Guardado => ({ dia: hoy(), pendientes: [], aprobadas: [], rechazadas: [] });

function leer(): Guardado {
  try {
    const bruto = localStorage.getItem(CLAVE);
    if (bruto) {
      const g = JSON.parse(bruto) as Guardado;
      if (g.dia === hoy()) {
        g.pendientes.forEach((p) => {
          p.fecha = new Date(p.fecha);
        });
        return g;
      }
    }
  } catch {
    /* si no se puede leer, se empieza vacío */
  }
  return vacio();
}

const quitarPendiente = (d: Guardado, unidad: string): Guardado => ({
  ...d,
  pendientes: d.pendientes.filter((p) => p.unidadNombre !== unidad),
});

export function useRecepcion() {
  const [datos, setDatos] = useState<Guardado>(leer);

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(datos));
    } catch {
      /* sin espacio o bloqueado: sigue funcionando en memoria */
    }
  }, [datos]);

  /** Agrega un parte por aprobar. Un nuevo envío de la misma unidad reemplaza al anterior. */
  const recibir = useCallback((parte: ParteGeonumerico) => {
    setDatos((d) => {
      const sin = quitarPendiente(d, parte.unidadNombre);
      return { ...sin, pendientes: [...sin.pendientes, parte] };
    });
  }, []);

  /** `guardar` es quien lo suma al consolidado. Si falla, el parte sigue pendiente. */
  const aprobar = useCallback(
    async (parte: ParteGeonumerico, guardar: (p: ParteGeonumerico) => Promise<void>) => {
      await guardar(parte);
      setDatos((d) => ({
        ...quitarPendiente(d, parte.unidadNombre),
        aprobadas: d.aprobadas.includes(parte.unidadNombre) ? d.aprobadas : [...d.aprobadas, parte.unidadNombre],
        rechazadas: d.rechazadas.filter((u) => u !== parte.unidadNombre),
      }));
    },
    []
  );

  const rechazar = useCallback(
    (parte: ParteGeonumerico) => {
      setDatos((d) => ({
        ...quitarPendiente(d, parte.unidadNombre),
        rechazadas: d.rechazadas.includes(parte.unidadNombre) ? d.rechazadas : [...d.rechazadas, parte.unidadNombre],
      }));
    },
    []
  );

  const limpiarHistorial = useCallback(() => {
    setDatos((d) => ({ ...d, aprobadas: [], rechazadas: [] }));
  }, []);

  return {
    pendientes: datos.pendientes,
    aprobadas: datos.aprobadas,
    rechazadas: datos.rechazadas,
    recibir,
    aprobar,
    rechazar,
    limpiarHistorial,
  };
}

export type Recepcion = ReturnType<typeof useRecepcion>;
