import type { NovedadesData, ParteGeonumerico } from './types';

const MAX_NOMBRES = 300;
const MAX_NUMERO = 99_999;

const ETIQUETAS = [
  'COMISIÓN',
  'EXCUSADO SERVICIO',
  'FRANQUICIA',
  'PERMISO',
  'VACACIONES',
  'SERVICIOS',
  'RETARDADO',
  'HORARIO FLEXIBLE',
  'OTROS',
];

function entero(v: unknown): number | null {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_NUMERO ? v : null;
}

// Valida y normaliza lo recibido: nunca se confía en el dispositivo remoto.
export function sanitizarParte(raw: unknown): ParteGeonumerico | string {
  if (!raw || typeof raw !== 'object') return 'Formato inválido.';
  const r = raw as Record<string, unknown>;

  const unidad = typeof r.unidadNombre === 'string' ? r.unidadNombre.trim().toUpperCase().slice(0, 60) : '';
  if (!unidad) return 'Falta el nombre de la unidad.';

  const efOf = entero(r.ef_of), efSub = entero(r.ef_sub), efPt = entero(r.ef_pt), efAxp = entero(r.ef_axp);
  if (efOf == null || efSub == null || efPt == null || efAxp == null) return 'Fuerza efectiva inválida.';

  let origen: unknown;
  try {
    origen = JSON.parse(typeof r.novedadesJSON === 'string' ? r.novedadesJSON : '{}');
  } catch {
    return 'Novedades inválidas.';
  }
  if (!origen || typeof origen !== 'object') return 'Novedades inválidas.';

  const dict: NovedadesData = {};
  const tot = { of: 0, sub: 0, pt: 0, axp: 0 };
  let totalNombres = 0;
  for (const etiqueta of ETIQUETAS) {
    const d = (origen as Record<string, unknown>)[etiqueta] as Record<string, unknown> | undefined;
    if (!d || typeof d !== 'object') continue;
    const n = { of: entero(d.of), sub: entero(d.sub), pt: entero(d.pt), axp: entero(d.axp) };
    if (n.of == null || n.sub == null || n.pt == null || n.axp == null) return `Cifras inválidas en ${etiqueta}.`;
    const nombres = (Array.isArray(d.nombres) ? d.nombres : [])
      .filter((x): x is string => typeof x === 'string' && x.trim() !== '')
      .map((x) => x.trim().toUpperCase().slice(0, 60));
    totalNombres += nombres.length;
    if (totalNombres > MAX_NOMBRES) return 'Demasiados nombres.';
    dict[etiqueta] = { nombres, of: n.of, sub: n.sub, pt: n.pt, axp: n.axp };
    tot.of += n.of; tot.sub += n.sub; tot.pt += n.pt; tot.axp += n.axp;
  }

  if (tot.of > efOf || tot.sub > efSub || tot.pt > efPt || tot.axp > efAxp) {
    return 'Las novedades superan la Fuerza Efectiva.';
  }

  return {
    titulo: 'Diario',
    fecha: new Date(),
    unidadNombre: unidad,
    ef_of: efOf, ef_sub: efSub, ef_pt: efPt, ef_axp: efAxp,
    nov_total_of: tot.of, nov_total_sub: tot.sub, nov_total_pt: tot.pt, nov_total_axp: tot.axp,
    elaboradoPor: typeof r.elaboradoPor === 'string' ? r.elaboradoPor.trim().slice(0, 60) : '',
    novedadesJSON: JSON.stringify(dict),
  };
}
