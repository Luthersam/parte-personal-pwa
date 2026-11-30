import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { esNativo } from './nativo';

// Comparte una imagen; si el navegador no puede compartir archivos, la descarga.
// En la app de Android el WebView no permite ni lo uno ni lo otro: se usa el compartir nativo.
export async function exportarImagen(canvas: HTMLCanvasElement, nombre: string, titulo: string) {
  try {
    if (esNativo()) {
      const { uri } = await Filesystem.writeFile({
        path: nombre,
        data: canvas.toDataURL('image/png').split(',')[1],
        directory: Directory.Cache,
      });
      await Share.share({ title: titulo, files: [uri] });
      return;
    }

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('No se pudo generar la imagen.');
    const file = new File([blob], nombre, { type: 'image/png' });

    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: titulo });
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
