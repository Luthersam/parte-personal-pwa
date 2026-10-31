import { Icono } from './Icono';
import { useBotonAtras } from './atras';
import type { EstadoConexion } from './useConexion';

// Textos de la ventana (cámbielos aquí)
const TEXTOS = {
  sin: {
    titulo: '¿Sin internet en pleno siglo 21?',
    cuerpo: 'Tranquilo: con los códigos QR puede enviar y recibir el parte sin conexión.',
  },
  inestable: {
    titulo: 'La conexión está inestable',
    cuerpo: 'Si falla, no se preocupe: puede enviar y recibir el parte con códigos QR, sin internet.',
  },
};

export function AvisoSinInternet({
  estado,
  onEnviar,
  onRecibir,
  onCerrar,
}: {
  estado: Exclude<EstadoConexion, 'buena'>;
  onEnviar: () => void;
  onRecibir: () => void;
  onCerrar: () => void;
}) {
  useBotonAtras(onCerrar);
  const t = TEXTOS[estado];

  return (
    <div className="dialogo-overlay" onClick={onCerrar}>
      <div
        className="dialogo"
        role="alertdialog"
        aria-modal="true"
        aria-label={t.titulo}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dialogo__cuerpo">
          <h3 style={{ fontSize: 22, marginBottom: 8 }}>{t.titulo}</h3>
          <p style={{ fontSize: 17, lineHeight: 1.45, marginBottom: 16 }}>{t.cuerpo}</p>
          <button className="btn btn--success" style={{ width: '100%', marginBottom: 10 }} onClick={onEnviar}>
            <Icono nombre="escanear" />
            ENVIAR SIN INTERNET
          </button>
          <button className="btn btn--primary" style={{ width: '100%', marginBottom: 10 }} onClick={onRecibir}>
            <Icono nombre="qr" />
            RECIBIR SIN INTERNET
          </button>
          <button className="btn-link" style={{ margin: 0 }} onClick={onCerrar}>
            Ahora no
          </button>
        </div>
      </div>
    </div>
  );
}
