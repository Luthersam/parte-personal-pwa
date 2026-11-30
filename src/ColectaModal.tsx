import { useEffect, useMemo, useRef, useState } from 'react';
import { sanitizarParte } from './parte';
import { esNativo } from './nativo';
import { KeepAwake } from '@capacitor-community/keep-awake';
import type { NovedadesData, ParteGeonumerico } from './types';
import { Icono } from './Icono';
import { useBotonAtras } from './atras';
import { codificarMensaje, Ensamblador } from './qrSinInternet';
import { MostrarCodigos } from './MostrarCodigos';
import { ScannerCodigos } from './ScannerCodigos';
import type { Recepcion } from './useRecepcion';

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
  onClose,
}: {
  recepcion: Recepcion;
  onAprobar: (parte: ParteGeonumerico) => Promise<void>;
  onClose: () => void;
}) {
  const [ocupado, setOcupado] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState('');
  const [nuevo, setNuevo] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [escaneando, setEscaneando] = useState(true);
  const [progreso, setProgreso] = useState('');
  const ensamblador = useRef(new Ensamblador());

  const { pendientes, aprobadas, rechazadas, confirmaciones } = recepcion;
  const confirmacionActual = confirmaciones[0];

  // Mantener la pantalla encendida mientras se reciben partes
  useEffect(() => {
    let wake: WakeLockSentinel | null = null;
    navigator.wakeLock?.request('screen').then((w) => (wake = w)).catch(() => {});
    return () => {
      wake?.release().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!nuevo) return;
    const id = setTimeout(() => setNuevo(''), 4000);
    return () => clearTimeout(id);
  }, [nuevo]);

  // En la app de Android, mantener la pantalla encendida mientras se reciben partes
  useEffect(() => {
    if (!esNativo()) return;
    void KeepAwake.keepAwake();
    return () => {
      void KeepAwake.allowSleep();
    };
  }, []);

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

    recepcion.recibir(parte);
    setNuevo(`Nuevo parte: ${parte.unidadNombre}`);
    navigator.vibrate?.(200); // solo Android; en iPhone se ignora
    setProgreso(`Recibido: ${parte.unidadNombre}. Revise y apruebe o rechace.`);
  };

  // Con partes sin decidir, avisa antes de cerrar
  const terminar = () => {
    if (pendientes.length > 0) setConfirmando(true);
    else onClose();
  };

  // Botón "atrás" de Android: cierra el aviso si está abierto; si no, intenta terminar
  useBotonAtras(() => {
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
            ? 'Pida a la unidad que escanee estos códigos con «Enviar mi parte».'
            : `No aprobado: ${confirmacionActual.msg}. Pida a la unidad que escanee estos códigos.`
        }
        textos={textosConfirmacion}
        textoFinal="LISTO, SIGUIENTE"
        onFinal={recepcion.siguienteConfirmacion}
      />
    );
  }

  return (
    <div className="reporte-modal-overlay">
      <div className="reporte-modal">
        <div className="reporte-modal__header">
          <div className="reporte-modal__logo-area">
            <div className="reporte-modal__shield"><Icono nombre="qr" size={24} /></div>
            <div className="reporte-modal__header-text">
              <h2>Recepción de partes</h2>
              <p>Con códigos QR, sin internet</p>
            </div>
          </div>
          <button className="reporte-modal__cerrar" onClick={terminar}>
            Cerrar
          </button>
        </div>

        {confirmando && (
          <div className="dialogo-overlay">
            <div className="dialogo" role="alertdialog" aria-modal="true" aria-label="Terminar la recepción">
              <div className="dialogo__cuerpo">
                <h3 style={{ fontSize: 22, marginBottom: 8 }}>¿Terminar la recepción?</h3>
                <p style={{ fontSize: 17, lineHeight: 1.45, marginBottom: 16 }}>
                  Hay {pendientes.length} {pendientes.length === 1 ? 'parte' : 'partes'} por aprobar. Quedan guardados en
                  este aparato y puede revisarlos después.
                </p>
                <button
                  className="btn btn--primary"
                  style={{ width: '100%', marginBottom: 10 }}
                  onClick={() => setConfirmando(false)}
                >
                  Seguir revisando
                </button>
                <button className="btn btn--danger" style={{ width: '100%' }} onClick={onClose}>
                  Terminar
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

          <div className="reporte-seccion-titulo">Recibir</div>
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
