# Parte de Personal — textos y respuestas para Google Play Console

Todo lo de aquí se copia y pega en Play Console. Todo está completo; solo revisa que el nombre y el correo sean los que quieres mostrar.

## Ficha de la tienda

| Campo | Valor |
|---|---|
| Nombre de la app (máx. 30) | `Parte de Personal` |
| Descripción breve (máx. 80) | `Consolide el parte de su equipo en minutos y en tiempo real.` |
| Categoría | Productividad (o Empresas) |
| Correo de contacto | `medaysanluc@gmail.com` |
| Política de privacidad | `https://parte-personal-pwa.vercel.app/privacidad.html` |
| Anuncios | No contiene anuncios |
| Acceso a la app | Sin inicio de sesión: todas las funciones están disponibles |
| Público objetivo | Mayores de 18 años |

### Descripción completa (máx. 4000)

```
Parte de Personal es una herramienta para elaborar el parte diario de disponibilidad de personal de forma rápida y clara.

Con ella puede:
• Registrar la fuerza efectiva de su unidad (OF, SUB/MNE, PT/PP, AXP).
• Anotar las novedades por categoría (comisión, excusado de servicio, franquicia, permiso, vacaciones, servicios, retardado, horario flexible y otros) con el nombre de cada funcionario.
• Ver al instante cuántos funcionarios quedan disponibles: fuerza efectiva menos novedades.
• Enviar y recibir partes entre celulares con códigos QR, sin internet ni señal, y aprobar o rechazar cada uno antes de que se sume al consolidado.
• Generar el reporte consolidado y compartirlo como imagen o como texto.

Pensada para usarse sin complicaciones: textos grandes, botones amplios y pasos claros.

Privacidad: no hay cuentas ni publicidad. Los partes se guardan en su dispositivo y pasan de un celular a otro solo mediante códigos QR. La cámara solo se usa para leer esos códigos.
```

## Imágenes

| Elemento | Archivo | Estado |
|---|---|---|
| Ícono (512×512) | `play-store/icono-512x512.png` | Listo |
| Gráfico de funciones (1024×500) | `play-store/grafico-de-funciones-1024x500.png` | Listo |
| Capturas de pantalla del teléfono (mín. 2, máx. 8) | `play-store/capturas/` (5 archivos, 1080×1920 (9:16)) | Listas |

**Capturas:** salen del emulador de Android con datos ficticios (unidades y nombres inventados), recortadas a
1080×1920 (9:16), que es una de las proporciones que pide Google (16:9 o 9:16).
Orden sugerido: formulario, novedades con nombres, consolidado, reporte y recibir por QR.

## Seguridad de los datos (formulario de Play Console)

Respuestas sugeridas, según cómo funciona la app. **Revísalas con quien responda por la parte
legal**; lo que declares debe coincidir con la política de privacidad y con el comportamiento real.

Como los partes ya no se transmiten por ninguna red, la respuesta cambia. **Revísala con quien
responda por la parte legal**: en Google, «recopilar» significa enviar datos fuera del dispositivo.

**¿La app recopila o comparte datos de usuario requeridos?** No: los nombres pasan de un celular a
otro solo por pantalla y cámara.

## Permisos que declara la app

| Permiso | Para qué |
|---|---|
| `INTERNET` | Lo requiere el componente web de la app; los partes no se envían por red. |
| `CAMERA` | Leer los códigos QR del parte y la confirmación. Es opcional: la cámara no es obligatoria para usar la app. |

## Clasificación de contenido (cuestionario)

Responde «No» a violencia, sexo, drogas, lenguaje soez, juegos de azar, compras dentro de la app,
contenido generado por usuarios visible a otros y ubicación compartida. Es una herramienta de
productividad, sin chat ni red social.

## Notas para el revisor de Google (campo «Instrucciones de acceso»)

```
La app no requiere cuenta ni inicio de sesión. Todas las funciones están disponibles al abrirla.

Para probar el flujo principal: llene el formulario (nombre de unidad, cantidades) y toque GUARDAR; luego REPORTE para ver el consolidado.

Envío entre dos dispositivos (opcional): en A toque ENVIAR MI PARTE, llene el parte y genere los códigos; en B toque RECIBIR PARTES y escanéelos; apruebe y muestre la confirmación a A.

La cámara se usa solo para leer esos códigos QR.
```

## Pasos finales en Play Console

1. Crear la app → subir `app-release.aab` a **Pruebas internas**.
2. Completar: ficha de la tienda, política de privacidad, seguridad de los datos, clasificación,
   público objetivo, anuncios y acceso a la app (con los datos de arriba).
3. Probar con tus testers y, si todo va bien, pasar a **Producción** (o a prueba cerrada si tu cuenta
   lo exige).
