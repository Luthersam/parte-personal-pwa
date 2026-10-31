import { useCallback, useEffect, useState } from 'react';
import type { Decision } from './colecta';
import type { ParteGeonumerico } from './types';

// Registro de la recepción del día, compartido por los dos métodos (internet y códigos QR).
// Se guarda en el aparato: sobrevive a una caída de internet, a cambiar de método y a recargar la app.

const CLAVE = 'partePersonalRecepcion';

export interface Confirmacion {
  unidad: string;
  ok: boolean;
  msg: string;
}

interface Guardado {
  dia: string; // se reinicia al cambiar de día
  pendientes: ParteGeonumerico[];
  aprobadas: string[];
  rechazadas: string[];
  origenes?: Record<string, 'internet' | 'qr'>; // por qué vía llegó cada pendiente (sobrevive a recargar)
}

/** Cómo se le responde a la unidad: por la conexión abierta (internet) o con códigos QR (sin internet). */
export type Via = { tipo: 'internet'; responder: (d: Decision) => void } | { tipo: 'qr' };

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

const quitarPendiente = (d: Guardado, unidad: string): Guardado => {
  const origenes = { ...d.origenes };
  delete origenes[unidad];
  return { ...d, pendientes: d.pendientes.filter((p) => p.unidadNombre !== unidad), origenes };
};

export function useRecepcion() {
  const [inicial] = useState<Guardado>(leer);
  const [datos, setDatos] = useState<Guardado>(inicial);
  const [confirmaciones, setConfirmaciones] = useState<Confirmacion[]>([]);
  // Tras recargar, los partes que llegaron por códigos QR siguen pudiendo confirmarse por códigos QR.
  // (Los de internet no: su conexión se perdió, y la unidad deberá reenviar.)
  const [vias] = useState(() => {
    const m = new Map<string, Via>();
    for (const [unidad, origen] of Object.entries(inicial.origenes ?? {})) {
      if (origen === 'qr') m.set(unidad, { tipo: 'qr' });
    }
    return m;
  });

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(datos));
    } catch {
      /* sin espacio o bloqueado: sigue funcionando en memoria */
    }
  }, [datos]);

  /** Agrega un parte por aprobar. Un nuevo envío de la misma unidad reemplaza al anterior. */
  const recibir = useCallback((parte: ParteGeonumerico, via: Via) => {
    const unidad = parte.unidadNombre;
    const anterior = vias.get(unidad);
    if (anterior?.tipo === 'internet') anterior.responder({ ok: false, msg: 'Reemplazado por un nuevo envío.' });
    vias.set(unidad, via);
    setDatos((d) => {
      const sin = quitarPendiente(d, unidad);
      return { ...sin, pendientes: [...sin.pendientes, parte], origenes: { ...sin.origenes, [unidad]: via.tipo } };
    });
  }, [vias]);

  /** Responde a la unidad por la vía por la que llegó el parte (si aún se puede). */
  const responder = useCallback((unidad: string, decision: Decision) => {
    const via = vias.get(unidad);
    if (via?.tipo === 'internet') via.responder(decision);
    else if (via?.tipo === 'qr') {
      setConfirmaciones((c) => [...c, { unidad, ok: decision.ok, msg: decision.ok ? '' : decision.msg }]);
    }
    vias.delete(unidad);
  }, [vias]);

  /** `guardar` es quien lo suma al consolidado. Si falla, el parte sigue pendiente. */
  const aprobar = useCallback(
    async (parte: ParteGeonumerico, guardar: (p: ParteGeonumerico) => Promise<void>) => {
      await guardar(parte);
      responder(parte.unidadNombre, { ok: true });
      setDatos((d) => ({
        ...quitarPendiente(d, parte.unidadNombre),
        aprobadas: d.aprobadas.includes(parte.unidadNombre) ? d.aprobadas : [...d.aprobadas, parte.unidadNombre],
        rechazadas: d.rechazadas.filter((u) => u !== parte.unidadNombre),
      }));
    },
    [responder]
  );

  const rechazar = useCallback(
    (parte: ParteGeonumerico, motivo: string) => {
      responder(parte.unidadNombre, { ok: false, msg: motivo });
      setDatos((d) => ({
        ...quitarPendiente(d, parte.unidadNombre),
        rechazadas: d.rechazadas.includes(parte.unidadNombre) ? d.rechazadas : [...d.rechazadas, parte.unidadNombre],
      }));
    },
    [responder]
  );

  /** Al terminar la recepción: avisa a las unidades de internet que esperaban. Los partes siguen guardados. */
  const avisarCierre = useCallback(
    (msg: string) => {
      for (const [unidad, via] of [...vias.entries()]) {
        if (via.tipo === 'internet') {
          via.responder({ ok: false, cierre: true, msg });
          vias.delete(unidad); // la conexión ya no existe; los de códigos QR conservan su vía
        }
      }
    },
    [vias]
  );

  const limpiarHistorial = useCallback(() => {
    setDatos((d) => ({ ...d, aprobadas: [], rechazadas: [] }));
  }, []);

  const siguienteConfirmacion = useCallback(() => setConfirmaciones((c) => c.slice(1)), []);

  return {
    pendientes: datos.pendientes,
    aprobadas: datos.aprobadas,
    rechazadas: datos.rechazadas,
    confirmaciones,
    recibir,
    aprobar,
    rechazar,
    avisarCierre,
    limpiarHistorial,
    siguienteConfirmacion,
  };
}

export type Recepcion = ReturnType<typeof useRecepcion>;
