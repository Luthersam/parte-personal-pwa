import QRCode from 'qrcode';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { esNativo } from './nativo';

// Comparte una imagen; si el navegador no puede compartir archivos, la descarga.
// En la app de Android el WebView no permite ni lo uno ni lo otro: se usa el compartir nativo.
export async function exportarImagen(canvas: HTMLCanvasElement, nombre: string, titulo: string, texto?: string) {
  try {
    if (esNativo()) {
      const { uri } = await Filesystem.writeFile({
        path: nombre,
        data: canvas.toDataURL('image/png').split(',')[1],
        directory: Directory.Cache,
      });
      await Share.share({ title: titulo, text: texto, files: [uri] });
      return;
    }

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('No se pudo generar la imagen.');
    const file = new File([blob], nombre, { type: 'image/png' });

    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: titulo, text: texto });
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = nombre;
      a.click();
      URL.revokeObjectURL(url);
    }
  } catch (err) {
    // El usuario cerró el diálogo de compartir: no es un error
    if (err instanceof Error && (err.name === 'AbortError' || /cancel/i.test(err.message))) return;
    throw err;
  }
}

// Imagen del QR de recepción, con su vencimiento, para enviarla a las unidades
export async function exportarQr(url: string, expiraEn: number) {
  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, url, { width: 640, margin: 2 });

  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 880;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo generar la imagen.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(qr, 40, 110, 640, 640);

  const vence = new Date(expiraEn).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' });
  ctx.fillStyle = '#111111';
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('PARTE DE PERSONAL', 360, 60);
  ctx.font = '28px sans-serif';
  ctx.fillText('Escanee para enviar su parte', 360, 100);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`Vence: ${vence}`, 360, 800);

  // El enlace va como texto: quien recibe la imagen en su celular no puede escanear su propia pantalla
  await exportarImagen(canvas, 'qr-parte-personal.png', 'QR de recepción', `Envíe su parte aquí: ${url}`);
}
