import { useMemo, useState } from 'react';
import { FormularioDetallado } from './components/FormularioDetallado';
import { MonitorEnVivo } from './components/MonitorEnVivo';
import type { useParteStore } from './useParteStore';
import { codificarMensaje } from './qrSinInternet';
import { compactarParte } from './parte';
import { MostrarCodigos } from './MostrarCodigos';
import { Icono } from './Icono';
import { useBotonAtras } from './atras';
import type { ParteGeonumerico } from './types';

type Paso = 'formulario' | 'codigos';

// Envío de parte sin internet: la unidad muestra códigos QR que el coordinador escanea.
// Usa los mismos datos de la pantalla principal: así no se pierde nada al entrar o salir.
export function EnvioSinInternet({
  store,
  onVolver,
}: {
  store: ReturnType<typeof useParteStore>;
  onVolver: () => void;
}) {
  const [intentado, setIntentado] = useState(false);
  const [paso, setPaso] = useState<Paso>('formulario');
  const [error, setError] = useState('');
  const [codigos, setCodigos] = useState<string[]>([]);
  useBotonAtras(() => (paso === 'formulario' ? onVolver() : setPaso('formulario')));

  const parteActual = useMemo<ParteGeonumerico>(() => {
    const totales = store.obtenerTotales();
    const s = store.store;
    return {
      titulo: 'Diario',
      fecha: new Date(),
      unidadNombre: s.unidadNombre.trim(),
      ef_of: s.ef.of,
      ef_sub: s.ef.sub,
      ef_pt: s.ef.pt,
      ef_axp: s.ef.axp,
      nov_total_of: totales.novedades.of,
      nov_total_sub: totales.novedades.sub,
      nov_total_pt: totales.novedades.pt,
      nov_total_axp: totales.novedades.axp,
      elaboradoPor: s.elaboradoPor,
      novedadesJSON: JSON.stringify(store.convertirADict()),
    };
  }, [store]);

  // Campos obligatorios para enviar, en el orden en que aparecen en el formulario
  const { ef, unidadNombre, elaboradoPor } = store.store;
  const faltantes = [
    !unidadNombre.trim() && { id: 'unidad-nombre', texto: 'Nombre de la unidad' },
    ef.of + ef.sub + ef.pt + ef.axp === 0 && { id: 'fuerza-efectiva', texto: 'Fuerza efectiva' },
    !elaboradoPor.trim() && { id: 'elaborado-por', texto: 'Elaborado por' },
  ].filter((x) => !!x);

  const generarCodigos = () => {
    const totales = store.obtenerTotales();
    setIntentado(true);
    setError('');
    if (faltantes.length > 0) {
      const campo = document.getElementById(faltantes[0].id);
      campo?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const entrada = campo instanceof HTMLInputElement ? campo : campo?.querySelector('input');
      entrada?.focus({ preventScroll: true });
      return;
    }
    if (Object.values(totales.disponible).some((v) => v < 0)) {
      return setError('Las novedades superan la Fuerza Efectiva.');
    }
    const sinNombre = Object.values(store.convertirADict()).reduce(
      (n, d) => n + Math.max(0, d.of + d.sub + d.pt + d.axp - d.nombres.length),
      0
    );
    const pregunta = `Faltan nombres de funcionarios con novedad (${sinNombre}). ¿Generar los códigos de todas formas?`;
    if (sinNombre > 0 && !confirm(pregunta)) return;
    setCodigos(codificarMensaje(compactarParte(parteActual)));
    setPaso('codigos');
  };

  return (
    <div className="app">
      <div className="app__header">
        <h1>PARTE DE PERSONAL</h1>
        <p>Envío al coordinador, sin internet</p>
      </div>
      <div className="app__content">
        {paso === 'formulario' && (
          <>
            <button className="btn-link" style={{ marginTop: 0 }} onClick={onVolver}>
              <Icono nombre="atras" />
              Volver al inicio
            </button>
            <MonitorEnVivo ef={store.store.ef} novedades={store.obtenerTotales().novedades} />
            <p className="formulario__ayuda">
              Los campos con <span className="formulario__asterisco">*</span> son obligatorios.
            </p>
            <FormularioDetallado
              obligatorios
              marcarFaltantes={intentado}
              unidadNombre={store.store.unidadNombre}
              elaboradoPor={store.store.elaboradoPor}
              ef={store.store.ef}
              comision={store.store.comision}
              excusado={store.store.excusado}
              franquicia={store.store.franquicia}
              permiso={store.store.permiso}
              vacaciones={store.store.vacaciones}
              servicios={store.store.servicios}
              retardado={store.store.retardado}
              horarioFlexible={store.store.horarioFlexible}
              otros={store.store.otros}
              nombresDict={store.store.nombresDict}
              onUnidadChange={(v) => store.setStore({ ...store.store, unidadNombre: v })}
              onElaboradoPorChange={(v) => store.setStore({ ...store.store, elaboradoPor: v })}
              onEFChange={store.updateEF}
              onNovedadChange={store.updateNovedad}
              onAddNombre={store.addNombre}
              onRemoveNombre={store.removeNombre}
            />
            {/* Los avisos van junto al botón, que es donde está mirando quien envía */}
            {intentado && faltantes.length > 0 && (
              <div className="aviso-error" role="alert" style={{ marginTop: 12 }}>
                Falta diligenciar: {faltantes.map((x) => x.texto).join(', ')}.
              </div>
            )}
            {error && (
              <div className="aviso-error" role="alert" style={{ marginTop: 12 }}>
                {error}
              </div>
            )}
            <div className="button-group" style={{ gridTemplateColumns: '1fr' }}>
              <button className="btn btn--success" onClick={generarCodigos}>
                <Icono nombre="qr" />
                GENERAR CÓDIGOS PARA EL COORDINADOR
              </button>
            </div>
          </>
        )}

        {paso === 'codigos' && (
          <button className="btn-link" style={{ marginTop: 0 }} onClick={() => setPaso('formulario')}>
            <Icono nombre="atras" />
            Corregir el parte
          </button>
        )}

        {paso === 'codigos' && (
          <MostrarCodigos
            titulo="Muestre estos códigos al coordinador"
            instruccion={
              codigos.length > 1
                ? `Un código por vez. El coordinador los escanea uno tras otro hasta completar ${codigos.length}.`
                : 'El coordinador lo escanea y revisa el parte.'
            }
            textos={codigos}
            textoFinal="LISTO, YA LO LEYÓ"
            onFinal={onVolver}
          />
        )}
      </div>
    </div>
  );
}
