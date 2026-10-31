import { useCallback, useEffect, useRef, useState } from 'react';
import { urlBase } from './nativo';

export type EstadoConexion = 'buena' | 'inestable' | 'sin';

const INTERVALO_MS = 20_000; // cada cuánto se comprueba
const LENTO_MS = 3_000; // más que esto = conexión lenta (inestable)
const LIMITE_MS = 5_000; // más que esto = sin respuesta

type Sondeo = 'ok' | 'lento' | 'falla';

// Pide un archivo diminuto de la propia página (no de terceros). Que el navegador diga «en línea»
// no basta: puede haber Wi-Fi sin internet. Por eso se comprueba de verdad.
async function sondear(): Promise<Sondeo> {
  const ctl = new AbortController();
  const corte = setTimeout(() => ctl.abort(), LIMITE_MS);
  const inicio = performance.now();
  try {
    await fetch(`${urlBase()}/favicon.svg?t=${Date.now()}`, { mode: 'no-cors', cache: 'no-store', signal: ctl.signal });
    return performance.now() - inicio > LENTO_MS ? 'lento' : 'ok';
  } catch {
    return 'falla';
  } finally {
    clearTimeout(corte);
  }
}

/**
 * Estado de la conexión: buena, inestable (lenta o con un fallo) o sin internet (dos fallos seguidos
 * o el aparato dice que no tiene red). `avisoPendiente` se activa solo al pasar de buena a mala,
 * para mostrar el aviso una vez por problema y no cada 20 segundos.
 */
export function useConexion() {
  const [estado, setEstado] = useState<EstadoConexion>('buena');
  const [avisoPendiente, setAvisoPendiente] = useState(false);
  const fallos = useRef(0);
  const anterior = useRef<EstadoConexion>('buena');

  useEffect(() => {
    let vivo = true;

    const aplicar = (nuevo: EstadoConexion) => {
      if (!vivo) return;
      if (nuevo !== 'buena' && anterior.current === 'buena') setAvisoPendiente(true);
      anterior.current = nuevo;
      setEstado(nuevo);
    };

    const evaluar = async () => {
      if (document.visibilityState === 'hidden') return; // sin gastar datos con la app en segundo plano
      if (!navigator.onLine) {
        fallos.current = 2;
        return aplicar('sin');
      }
      const r = await sondear();
      if (r === 'ok') {
        fallos.current = 0;
        return aplicar('buena');
      }
      if (r === 'falla') fallos.current += 1;
      aplicar(r === 'falla' && fallos.current >= 2 ? 'sin' : 'inestable');
    };

    const alCambiar = () => void evaluar();
    void evaluar();
    const id = window.setInterval(alCambiar, INTERVALO_MS);
    window.addEventListener('online', alCambiar);
    window.addEventListener('offline', alCambiar);
    document.addEventListener('visibilitychange', alCambiar);
    return () => {
      vivo = false;
      window.clearInterval(id);
      window.removeEventListener('online', alCambiar);
      window.removeEventListener('offline', alCambiar);
      document.removeEventListener('visibilitychange', alCambiar);
    };
  }, []);

  const descartarAviso = useCallback(() => setAvisoPendiente(false), []);
  return { estado, avisoPendiente, descartarAviso };
}
