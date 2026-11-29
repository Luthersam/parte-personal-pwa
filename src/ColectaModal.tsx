import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { iniciarColecta, sanitizarParte } from './colecta';
import type { Colecta, Decision } from './colecta';
import type { NovedadesData, ParteGeonumerico } from './types';
import { Icono } from './Icono';
import { exportarQr } from './exportar';
import { useBotonAtras } from './atras';
import { esNativo } from './nativo';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { codificarMensaje, Ensamblador } from './qrSinInternet';
import { MostrarCodigos } from './MostrarCodigos';
import { ScannerCodigos } from './ScannerCodigos';
import type { Recepcion } from './useRecepcion';
import type { EstadoConexion } from './useConexion';

function formatoRestante(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function novedadesDe(parte: ParteGeonumerico): NovedadesData {
  try {
    return JSON.parse(parte.novedadesJSON || '{}');
  } catch {
    return {};
  }
}

export function TarjetaPendiente({
  parte,
  onAprobar,
  onRechazar,
  ocupado,
}: {
  parte: ParteGeonumerico;
  onAprobar: () => void;
  onRechazar: () => void;
  ocupado: boolean;
}) {
  const nov = novedadesDe(parte);
  const disp = {
    of: parte.ef_of - parte.nov_total_of,
    sub: parte.ef_sub - parte.nov_total_sub,
    pt: parte.ef_pt - parte.nov_total_pt,
    axp: parte.ef_axp - parte.nov_total_axp,
  };
  const fila = (t: string, a: number, b: number, c: number, d: number) => (
    <tr>
      <td>{t}</td>
      <td>{a}</td>
      <td>{b}</td>
      <td>{c}</td>
      <td>{d}</td>
    </tr>
  );

  return (
    <div style={{ border: '2px solid #c8a000', borderRadius: 8, padding: 10, margin: '8px 0', textAlign: 'left' }}>
      <div style={{ fontWeight: 800, fontSize: 18 }}>{parte.unidadNombre}</div>
      {parte.elaboradoPor && <div style={{ fontSize: 14, color: '#444' }}>Elaboró: {parte.elaboradoPor.toUpperCase()}</div>}

      <table className="reporte-tabla-resumen" style={{ marginTop: 6 }}>
        <thead>
          <tr>
            <th></th>
            <th>OF</th>
            <th>SUB/MNE</th>
            <th>PT/PP</th>
            <th>AXP</th>
          </tr>
        </thead>
        <tbody>
          {fila('EFECTIVA', parte.ef_of, parte.ef_sub, parte.ef_pt, parte.ef_axp)}
          {fila('NOVEDADES', parte.nov_total_of, parte.nov_total_sub, parte.nov_total_pt, parte.nov_total_axp)}
          {fila('DISPONIBLE', disp.of, disp.sub, disp.pt, disp.axp)}
        </tbody>
      </table>

      {Object.entries(nov).map(([cat, d]) => (
        <div key={cat} style={{ fontSize: 14, marginTop: 8 }}>
          <b>{cat}</b> — OF {d.of} · SUB/MNE {d.sub} · PT/PP {d.pt} · AXP {d.axp}
          {d.nombres.length > 0 && (
            <ul style={{ margin: '2px 0 0', paddingLeft: 18 }}>
              {d.nombres.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          )}
        </div>
      ))}

      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button className="btn btn--success" style={{ flex: 1 }} disabled={ocupado} onClick={onAprobar}>
          <Icono nombre="guardar" />
          APROBAR
        </button>
        <button className="btn btn--danger" style={{ flex: 1 }} disabled={ocupado} onClick={onRechazar}>
          <Icono nombre="cerrar" />
          RECHAZAR
        </button>
      </div>
    </div>
  );
}

export function ColectaModal({
  recepcion,
  onAprobar,
  conexion,
  modo,
  onClose,
}: {
  recepcion: Recepcion;
  onAprobar: (parte: ParteGeonumerico) => Promise<void>;
  conexion: EstadoConexion;
  modo: 'internet' | 'sin';
  onClose: () => void;
}) {
  const [qr, setQr] = useState('');
  const [exportando, setExportando] = useState(false);
  const [errorExportar, setErrorExportar] = useState('');
  const [estado, setEstado] = useState<'iniciando' | 'abierta' | 'reconectando' | 'error' | 'cerrada'>('iniciando');
  const [detalle, setDetalle] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState('');
  const [restante, setRestante] = useState(0);
  const [nuevo, setNuevo] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [cerrando, setCerrando] = useState(false);
  const [escaneando, setEscaneando] = useState(modo === 'sin');
  const [progreso, setProgreso] = useState('');
  const colectaRef = useRef<Colecta | null>(null);
  const ensamblador = useRef(new Ensamblador());
  const vivo = useRef(true);

  const { pendientes, aprobadas, rechazadas, confirmaciones } = recepcion;
  const confirmacionActual = confirmaciones[0];

  // Abre (o vuelve a abrir) la recepción por internet. No bloquea nada: si falla, queda el escáner.
  const iniciar = useCallback(() => {
    if (colectaRef.current) return; // ya hay una abierta
    iniciarColecta({
      onRecibido: (parte) =>
        new Promise<Decision>((resolve) => {
          recepcion.recibir(parte, { tipo: 'internet', responder: resolve });
          setNuevo(`Nuevo parte: ${parte.unidadNombre}`);
          navigator.vibrate?.(200); // solo Android; en iPhone se ignora
        }),
      onEstado: (e, d) => {
        if (!vivo.current) return;
        setEstado(e);
        if (d) setDetalle(d);
        if (e === 'cerrada') colectaRef.current = null;
      },
    })
      .then(async (c) => {
        if (!vivo.current) return c.cerrar();
        colectaRef.current = c;
        setQr(await QRCode.toDataURL(c.url, { width: 280, margin: 1 }));
        setRestante(c.expiraEn - Date.now());
      })
      .catch(() => {
        /* el estado de error ya se informó en onEstado */
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recepcion.recibir es estable
  }, [recepcion.recibir]);

  useEffect(() => {
    vivo.current = true;
    let wake: WakeLockSentinel | null = null;
    iniciar();
    // Mantener la pantalla encendida: si el coordinador se desconecta, no entra nada
    navigator.wakeLock?.request('screen').then((w) => (wake = w)).catch(() => {});
    return () => {
      vivo.current = false;
      colectaRef.current?.cerrar();
      colectaRef.current = null;
      wake?.release().catch(() => {});
    };
  }, [iniciar]);

  // Si no se pudo abrir por falta de internet y la conexión vuelve, se reintenta sola
  useEffect(() => {
    if (conexion === 'buena' && estado === 'error') iniciar();
  }, [conexion, estado, iniciar]);

  useEffect(() => {
    if (!nuevo) return;
    const id = setTimeout(() => setNuevo(''), 4000);
    return () => clearTimeout(id);
  }, [nuevo]);

  useEffect(() => {
    const c = colectaRef.current;
    if (!c || (estado !== 'abierta' && estado !== 'reconectando')) return;
    const id = setInterval(() => setRestante(c.expiraEn - Date.now()), 1000);
    return () => clearInterval(id);
  }, [estado, qr]);

  // En la app de Android, mantener la pantalla encendida mientras se reciben partes
  useEffect(() => {
    if (!esNativo()) return;
    void KeepAwake.keepAwake();
    return () => {
      void KeepAwake.allowSleep();
    };
  }, []);

  const exportar = async () => {
    const c = colectaRef.current;
    if (!c) return;
    setExportando(true);
    setErrorExportar('');
    try {
      await exportarQr(c.url, c.expiraEn);
    } catch (err) {
      console.error('Error exportando QR:', err);
      setErrorExportar('No se pudo exportar el QR.');
    } finally {
      setExportando(false);
    }
  };

  const aprobar = async (parte: ParteGeonumerico) => {
    setOcupado(true);
    setErrorGuardar('');
    try {
      await recepcion.aprobar(parte, onAprobar); // se guarda y se suma al panel principal
    } catch (err) {
      setErrorGuardar(`No se pudo guardar ${parte.unidadNombre}: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setOcupado(false);
    }
  };

  const rechazar = (parte: ParteGeonumerico) => {
    const motivo = window.prompt(`Motivo del rechazo de ${parte.unidadNombre} (la unidad lo verá):`, '');
    if (motivo === null) return; // canceló
    recepcion.rechazar(parte, motivo.trim() || 'Rechazado por el coordinador.');
  };

  // Un parte recibido con códigos QR (sin internet)
  const alLeer = (texto: string) => {
    const r = ensamblador.current.agregar(texto);
    if (r.estado === 'parcial') return setProgreso(`Parte: recibidos ${r.recibidos} de ${r.total}`);
    if (r.estado === 'error') {
      ensamblador.current.reiniciar();
      return setProgreso(r.msg);
    }
    if (r.estado !== 'completo') return;

    ensamblador.current.reiniciar();
    const valor = r.valor as { tipo?: string; parte?: unknown };
    if (valor?.tipo !== 'parte') return setProgreso('Ese código no es de un parte.');
    const parte = sanitizarParte(valor.parte);
    if (typeof parte === 'string') return setProgreso(parte);

    recepcion.recibir(parte, { tipo: 'qr' });
    setProgreso(`Recibido: ${parte.unidadNombre}. Revise y apruebe o rechace.`);
  };

  // Con partes sin decidir, avisa antes de cerrar
  const terminar = () => {
    if (pendientes.length > 0) setConfirmando(true);
    else onClose();
  };

  // Avisa a las unidades de internet que esperaban y deja un instante para que el aviso llegue.
  // Los partes pendientes NO se pierden: quedan guardados para revisarlos después.
  const terminarYAvisar = async () => {
    setCerrando(true);
    recepcion.avisarCierre('El coordinador cerró la recepción antes de revisar su parte. Pídale un QR nuevo y reenvíelo.');
    await new Promise((r) => setTimeout(r, 800));
    onClose();
  };

  // Botón "atrás" de Android: cierra el aviso si está abierto; si no, intenta terminar
  useBotonAtras(() => {
    if (cerrando) return;
    if (escaneando) setEscaneando(false);
    else if (confirmando) setConfirmando(false);
    else terminar();
  });

  const textosConfirmacion = useMemo(
    () =>
      confirmacionActual
        ? codificarMensaje({
            tipo: 'ack',
            unidad: confirmacionActual.unidad,
            ok: confirmacionActual.ok,
            msg: confirmacionActual.msg,
          })
        : [],
    [confirmacionActual]
  );

  if (escaneando) {
    return (
      <ScannerCodigos
        titulo="Escanear partes"
        instruccion="Apunte la cámara a los códigos de la unidad, uno tras otro."
        progreso={progreso}
        onTexto={alLeer}
        onCerrar={() => setEscaneando(false)}
      />
    );
  }

  if (confirmacionActual) {
    return (
      <MostrarCodigos
        titulo={`Confirmación para ${confirmacionActual.unidad}`}
        instruccion={
          confirmacionActual.ok
            ? 'Pida a la unidad que escanee estos códigos con «Enviar sin internet».'
            : `No aprobado: ${confirmacionActual.msg}. Pida a la unidad que escanee estos códigos.`
        }
        textos={textosConfirmacion}
        textoFinal="LISTO, SIGUIENTE"
        onFinal={recepcion.siguienteConfirmacion}
      />
    );
  }

  const enLinea = estado === 'abierta' || estado === 'reconectando';

  return (
    <div className="reporte-modal-overlay">
      <div className="reporte-modal">
        <div className="reporte-modal__header">
          <div className="reporte-modal__logo-area">
            <div className="reporte-modal__shield"><Icono nombre="qr" size={24} /></div>
            <div className="reporte-modal__header-text">
              <h2>Recepción de partes</h2>
              <p>Por internet o con códigos QR, sin internet</p>
            </div>
          </div>
          <button className="reporte-modal__cerrar" onClick={terminar}>
            {enLinea ? 'Terminar' : 'Cerrar'}
          </button>
        </div>

        {confirmando && (
          <div className="dialogo-overlay">
            <div className="dialogo" role="alertdialog" aria-modal="true" aria-label="Terminar la recepción">
              <div className="dialogo__cuerpo">
                <h3 style={{ fontSize: 22, marginBottom: 8 }}>¿Terminar la recepción?</h3>
                <p style={{ fontSize: 17, lineHeight: 1.45, marginBottom: 16 }}>
                  Hay {pendientes.length} {pendientes.length === 1 ? 'parte' : 'partes'} por aprobar. Quedan guardados en
                  este aparato y puede revisarlos después. Las unidades que enviaron por internet tendrán que reenviar
                  para recibir la respuesta.
                </p>
                <button
                  className="btn btn--primary"
                  style={{ width: '100%', marginBottom: 10 }}
                  disabled={cerrando}
                  onClick={() => setConfirmando(false)}
                >
                  Seguir revisando
                </button>
                <button className="btn btn--danger" style={{ width: '100%' }} disabled={cerrando} onClick={terminarYAvisar}>
                  {cerrando ? 'Avisando a las unidades...' : 'Terminar'}
                </button>
              </div>
            </div>
          </div>
        )}

        {nuevo && (
          <div className="toast" role="status">
            <Icono nombre="campana" />
            {nuevo}
          </div>
        )}

        <div className="reporte-modal__body" style={{ textAlign: 'center' }}>
          {pendientes.length > 0 && (
            <>
              <div className="reporte-seccion-titulo">Por aprobar ({pendientes.length})</div>
              {errorGuardar && <p style={{ color: '#b3261e', fontSize: 15, fontWeight: 700 }}>{errorGuardar}</p>}
              {pendientes.map((p) => (
                <TarjetaPendiente
                  key={p.unidadNombre}
                  parte={p}
                  ocupado={ocupado}
                  onAprobar={() => aprobar(p)}
                  onRechazar={() => rechazar(p)}
                />
              ))}
            </>
          )}

          <div className="reporte-seccion-titulo">Por internet</div>
          {estado === 'iniciando' && <p>Conectando...</p>}

          {estado === 'error' && (
            <div className="aviso-offline" style={{ textAlign: 'left' }}>
              <p className="aviso-offline__texto">Sin conexión con el servicio</p>
              <p style={{ fontSize: 15, margin: '0 0 10px' }}>
                {detalle ? `${detalle}. ` : ''}Los partes ya recibidos se conservan. Puede seguir con el escáner sin
                internet, o reintentar cuando vuelva la conexión (se reintenta sola).
              </p>
              <button className="btn btn--primary" style={{ width: '100%' }} onClick={iniciar}>
                Reintentar
              </button>
            </div>
          )}

          {estado === 'cerrada' && <p>La recepción por internet terminó. Los partes aprobados quedaron guardados.</p>}

          {estado === 'reconectando' && (
            <div className="aviso-offline" style={{ textAlign: 'left' }}>
              <p className="aviso-offline__texto">Se cayó la conexión: reconectando...</p>
              <p style={{ fontSize: 15, margin: 0 }}>
                Lo recibido se conserva y el mismo QR sirve cuando vuelva internet. Mientras tanto use el escáner sin
                internet.
              </p>
            </div>
          )}

          {enLinea && qr && (
            <>
              <img
                src={qr}
                alt="QR de recepción"
                width={pendientes.length ? 160 : 280}
                height={pendientes.length ? 160 : 280}
                style={{ maxWidth: '100%', opacity: estado === 'reconectando' ? 0.55 : 1 }}
              />
              <p style={{ fontSize: 18, margin: '8px 0' }}>
                Vence en <b>{formatoRestante(restante)}</b>
              </p>
              <button
                className="btn btn--primary"
                style={{ width: '100%', marginBottom: 8 }}
                disabled={exportando}
                onClick={exportar}
              >
                <Icono nombre="imagen" />
                {exportando ? 'GENERANDO...' : 'EXPORTAR QR'}
              </button>
              {errorExportar && <p style={{ color: '#b3261e', fontSize: 15, fontWeight: 700 }}>{errorExportar}</p>}
              <p style={{ fontSize: 14, color: '#444', margin: 0 }}>
                Mantenga esta pantalla abierta mientras las unidades envían.
              </p>
              <p style={{ fontSize: 14, color: '#444', margin: '6px 0 0' }}>
                Si alguien no logra conectarse, prueben con la misma red Wi-Fi y eviten compartir internet desde un
                celular.
              </p>
            </>
          )}

          <div className="reporte-seccion-titulo">Sin internet</div>
          <button className="btn btn--primary" style={{ width: '100%', marginBottom: 6 }} onClick={() => setEscaneando(true)}>
            <Icono nombre="escanear" />
            ESCANEAR PARTE (CÓDIGOS QR)
          </button>
          {progreso && (
            <p className="instalar-nota" role="status" style={{ marginTop: 4 }}>
              {progreso}
            </p>
          )}

          <div className="reporte-seccion-titulo">Aprobadas ({aprobadas.length})</div>
          {aprobadas.length === 0 ? (
            <p style={{ fontSize: 15, color: '#444' }}>Aún no hay partes aprobados.</p>
          ) : (
            <ul style={{ textAlign: 'left', fontSize: 16, fontWeight: 600, listStyle: 'none' }}>
              {aprobadas.map((u) => (
                <li key={u} className="lista-icono">
                  <Icono nombre="circuloOk" className="icono--ok" />
                  {u}
                </li>
              ))}
            </ul>
          )}

          {rechazadas.length > 0 && (
            <>
              <div className="reporte-seccion-titulo">Rechazadas ({rechazadas.length})</div>
              <ul style={{ textAlign: 'left', fontSize: 16, fontWeight: 600, listStyle: 'none' }}>
                {rechazadas.map((u) => (
                  <li key={u} className="lista-icono">
                    <Icono nombre="circuloX" className="icono--error" />
                    {u}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
