# NexoDesign: informe de auditoría de seguridad

**Fecha:** 15/12/2026
**Alcance:** el paquete `NexoDesign_claude-1.zip` (index.html, 2 videos MP4, 3 imágenes) y su publicación prevista en Hostinger.
**Referencias:** OWASP Top 10 (2021), OWASP Secure Headers Project, OWASP Cheat Sheets (CSP, Clickjacking, DOM XSS, HTML5 Security), MDN.

> Este informe no declara que el sitio sea invulnerable. Describe lo que se encontró, lo que se corrigió, lo que se probó realmente y lo que queda como riesgo.

---

## 0. Actualización del 17/12/2026: versión con página de planes

Esta actualización audita la versión definitiva que enviaste (`public_html.zip`): la página de inicio renovada (servicios con enlaces, planes desde $90.000, 14 preguntas frecuentes) y la nueva página **`/planes/`** (páginas web, tiendas online, reservas y turnos, sistemas a medida, mantenimiento, condiciones y preguntas frecuentes). Las secciones 1 a 7 de abajo corresponden a la primera auditoría y siguen vigentes para todo lo compartido (CSP, cabeceras, fuentes, videos, `.htaccess`).

### 0.1 Revisión de la nueva versión
| Control | Inicio | `/planes/` |
|---|---|---|
| Scripts en línea, `eval`, manejadores `on*=` | ninguno | ninguno (la página no usa JavaScript) |
| Atributos `style=""` y bloques `<style>` | ninguno | ninguno |
| Formularios, `<iframe>`, `<object>` | ninguno | ninguno |
| CSP en `<meta>` (respaldo de la cabecera) | presente | presente, idéntica |
| Recursos de terceros | ninguno | ninguno |
| Enlaces externos | 2 (WhatsApp, Instagram) con `rel="noopener noreferrer"`, sin `target="_blank"` | 22 a `wa.me/5491138937663`, todos con `rel="noopener noreferrer"` y texto codificado en la URL |
| IDs duplicados | 0 de 14 | 0 de 34 |
| Enlaces internos y anclas rotas (incluidas las que van de una página a la otra) | 0 | 0 |
| Validación HTML (html-validate, reglas recomendadas) | válido | válido (1 sugerencia de estilo: usar `<section>` en lugar de `role="region"`) |

**No se encontraron vulnerabilidades nuevas.** La nueva página respeta todas las restricciones de la primera auditoría, así que funciona sin `unsafe-inline` y sin cambios en la CSP.

### 0.2 Cambios aplicados en esta actualización
| # | Cambio | Motivo (OWASP) |
|---|---|---|
| U1 | **Página de error propia `404.html`**, con `ErrorDocument 404` y `ErrorDocument 403` en `.htaccess`. Usa rutas absolutas, así que se ve bien en cualquier profundidad (por ejemplo `/planes/x/y`). Lleva `noindex` y la misma CSP. | A05, configuración insegura: la página de error genérica del hosting revela el software del servidor. Mostrar también los 403 como "no encontrada" evita confirmar que un archivo protegido existe. |
| U2 | **`/.well-known/security.txt`** (RFC 9116), con el correo comercial público como contacto y vencimiento el 01/12/2027. | Les da a los investigadores de seguridad una vía para avisarte de un problema en lugar de publicarlo. Usa solo información que ya es pública. |
| U3 | Caché `no-cache` también para `.txt`. | Que una actualización de `security.txt` se vea enseguida. |
| U4 | `verificar-produccion.sh` comprueba además `/planes/`, la 404 propia y el `security.txt`. | Verificación después de publicar. |
| U5 | `planes/index.html` pasó de 16 líneas (el cuerpo entero en una línea de ~40.000 caracteres) a 869 líneas indentadas. Los saltos se agregaron **solo entre elementos de bloque**; el contenido de párrafos, títulos, celdas y elementos en línea (`.btn`, `.tag`) no se tocó. Script: `herramientas/pruebas/formatear-html.py`. | Mantenibilidad: con el código legible es más fácil revisar cambios y no romper etiquetas. No cambia la seguridad. Verificado: DOM equivalente (sin contar espacios entre bloques), texto visible idéntico, capturas idénticas en las 6 combinaciones de planes y HTML válido. |

**Lo que no se tocó:** `index.html`, el contenido de `planes/index.html` (solo se formateó, ver U5), `planes.css`, `styles.css`, `main.js`, imágenes, videos y fuentes. Son **idénticos byte a byte** a tu zip (verificado: el HTML servido es igual al tuyo en todas las pruebas).


**Cambios de contenido pedidos (17/12/2026):**
- Se quitó de `/planes/` la sección "04 / Operaciones conectadas: Sistemas empresariales a medida" (Business Dashboard, Business Management, CRM, Inventory Management, Business Automation, Integrations y Custom Software) y su botón "Sistemas a medida" del menú de categorías. Las secciones siguientes se renumeraron: Mantenimiento 05→04, Estándares 06→05, Transparencia 07→06.
- Se quitó el enlace "Inicio" del encabezado de `/planes/`.
- En la navbar de Inicio, "Planes" ahora lleva a la subpágina `planes/` (antes bajaba a la sección de planes de la misma página).
- Los dos enlaces de Inicio que iban a `planes/#sistemas-a-medida` (el servicio "04 Sistemas a medida" y el botón de la tarjeta "Sistemas a Medida") ahora abren WhatsApp con el mensaje "Hola, quiero asesoramiento sobre sistemas a medida.", con `rel="noopener noreferrer"`. Sus textos pasaron de "Ver planes" a "Consultar" y de "Explorar soluciones" a "Consultar por WhatsApp", para que coincidan con el destino.
- Verificado después de los cambios: 0 enlaces o anclas rotos, 0 IDs duplicados, HTML válido, y 0 errores, 0 violaciones de CSP y 0 hosts de terceros en ambas páginas (escritorio y móvil, claro y oscuro). El clic en "Planes" de la navbar llega a `/planes/`.

### 0.3 Resultados reales de las pruebas de esta versión
Mismo entorno que antes (Apache 2.4.58 con el `.htaccess` real, Chromium 158 vía Playwright, Lighthouse 12).

- **Regresión:** se probaron 2 páginas × 3 tamaños (1440, 820 y 390 px) × claro/oscuro = 12 combinaciones. En todas, el HTML servido y el texto visible son idénticos a tu versión. En 4 combinaciones aparecieron franjas de 4 a 7 px de diferencia; como el HTML y los recursos son idénticos, salen del momento en que se tomó la captura.
- **Consola, CSP y red:** **0** errores de JavaScript, **0** violaciones de CSP, **0** peticiones fallidas y **0** hosts de terceros en las 12 combinaciones. La única línea en consola de la 404 es el propio estado 404 del documento, que es el comportamiento esperado.
- **Funcionamiento:** la fuente Montserrat carga y las preguntas frecuentes se despliegan. Se probó la navegación con clics reales: Inicio → `planes/#tiendas-online`, Planes → `../#proyectos` y el botón "Comparar todos los planes"; todas llegan a la sección correcta.
- **Ataques simulados sobre `/planes/`:** quedaron bloqueados `eval` y `new Function` (probados desde un script del mismo origen en `/planes/`), la inyección de `<script src>` externo y de HTML (Trusted Types), los `style=""` inyectados, las imágenes y `fetch` externos, la inyección de `<base>` y el enmarcado desde otro origen.
- **Servidor:** `/planes` redirige con 301 a `/planes/`; las rutas inexistentes devuelven 404 con la página propia, también en subcarpetas; `/.htaccess` da 403 con la página propia; `/.env` da 404; `security.txt` responde 200 como `text/plain`. `verificar-produccion.sh`: **33 OK / 0 fallas**.
- **Lighthouse:**

| Página | Rendimiento | Accesibilidad | Buenas prácticas | SEO* | LCP | CLS |
|---|---|---|---|---|---|---|
| Inicio, móvil | 99 | 96 | 100 | 92 | 2,0 s | 0 |
| Inicio, escritorio | 100 | 96 | 100 | 92 | 0,5 s | 0 |
| Planes, móvil | 100 | 100 | 100 | 92 | 1,7 s | 0 |
| Planes, escritorio | 100 | 100 | 100 | 92 | 0,5 s | 0 |

\* La baja de SEO es el mismo artefacto de la vez pasada (`robots.txt` bloqueado por `connect-src 'none'` dentro de Lighthouse) y no afecta a los buscadores. En Inicio, accesibilidad marca contraste de color en algunos textos: es parte del diseño y no se cambió.

**Limitaciones (iguales que antes):** no se probó en LiteSpeed ni en el hosting real; solo se probó en Chromium (Firefox y Safari no están disponibles en este entorno); el modo móvil fue emulado.

### 0.4 Observaciones de contenido (no son de seguridad, no se cambiaron)
- En `/planes/`, el botón de asesoramiento personalizado abre WhatsApp con el texto "quiero asesoramiento sobre **asesoramiento personalizado**" (palabra repetida).
- En las preguntas frecuentes de Inicio, la respuesta sobre landing y web comercial habla de "**Business**", pero la tarjeta de Inicio se llama "**Web Comercial**".

### 0.5 Riesgos residuales nuevos
- Hay que **renovar `security.txt` antes del 01/12/2027**: un archivo vencido indica que el contacto puede no estar vigente.
- La 404 usa rutas absolutas (`/assets/...`), así que el sitio debe estar en la **raíz del dominio**. Si lo publicás en una subcarpeta, hay que ajustar esas rutas y el `ErrorDocument`.

---

## 1. Resumen ejecutivo

NexoDesign es un sitio **100 % estático**: una página HTML, sin formularios, sin backend, sin base de datos, sin cookies, sin analítica y sin entradas de usuario. Esa arquitectura ya elimina las clases de vulnerabilidades más graves (inyección SQL, XSS almacenado o reflejado, CSRF, problemas de autenticación). Por eso **no hay hallazgos críticos ni altos**, y no se inventaron.

Los riesgos reales estaban en la **configuración de entrega** y en las **dependencias externas**:

- no había CSP ni cabeceras de seguridad (clickjacking posible, sin defensa en profundidad);
- Google Fonts enviaba la IP de cada visitante a Google y era la única dependencia de terceros;
- todo el CSS, el JS y tres imágenes estaban incrustados en el HTML (200 KB), lo que impedía una CSP estricta;
- no se incluía ninguna configuración de servidor (HTTPS, protección de archivos, listado de directorios).

Además apareció un **problema funcional importante**: los dos videos están en **HEVC/H.265**. En Chromium sin decodificador HEVC solo se reproducía el **audio**, sin imagen (verificado en las pruebas). Se corrigió sin tocar los originales.

| Severidad | Encontrados | Corregidos en el código | Requieren el panel de Hostinger / acción manual |
|---|---|---|---|
| Crítica | 0 | n/a | n/a |
| Alta | 0 | n/a | n/a |
| Media | 4 | 4 | 1 (HTTPS/SSL activo y HSTS) |
| Baja | 4 | 4 | n/a |
| Informativa | 7 | 4 | n/a (3 aceptados o documentados) |

---

## 2. Hallazgos

### Medios

**M1. Sin Content-Security-Policy; scripts, estilos e imágenes en línea**
- *Evidencia:* `<script>` en línea al final del `<body>`, un `<style>` de 163 KB con una imagen `data:` en base64, 9 atributos `style=""`, favicon y logo como `data:image/jpeg`.
- *Riesgo:* ninguna barrera si se llegara a inyectar HTML (por ejemplo, si se edita la página en el futuro, se compromete la cuenta del hosting o se agrega un widget de terceros). Con contenido en línea tampoco se puede aplicar una CSP sin `'unsafe-inline'`.
- *Corrección:* JS → `assets/js/main.js`, CSS → `assets/css/styles.css`, imágenes base64 → archivos en `assets/img/`, atributos `style` → clases utilitarias con los mismos valores. CSP estricta **sin `unsafe-inline` ni `unsafe-eval`**, más Trusted Types (sección 4).

**M2. Clickjacking (OWASP A05: configuración insegura)**
- *Evidencia:* sin `X-Frame-Options` ni `frame-ancestors`.
- *Riesgo:* un sitio ajeno podía mostrar NexoDesign dentro de un `<iframe>` y superponer elementos para inducir clics (por ejemplo, en los botones de WhatsApp) o suplantar la marca.
- *Corrección:* `frame-ancestors 'none'` + `X-Frame-Options: DENY`. **Probado:** Chromium bloquea el enmarcado desde otro origen.

**M3. Dependencia de terceros: Google Fonts (privacidad y cadena de suministro)**
- *Evidencia:* `fonts.googleapis.com` y `fonts.gstatic.com` en cada visita.
- *Riesgo de privacidad:* se transfiere la IP y el User-Agent de cada visitante a Google sin aviso (relevante para la Ley 25.326 de Argentina y para visitantes de la UE; hay jurisprudencia europea que sancionó exactamente esto).
- *Riesgo de cadena de suministro:* esa hoja de estilos se genera dinámicamente según el navegador, así que **no admite SRI**.
- *Corrección:* Montserrat alojada localmente (licencia SIL OFL 1.1, que se incluye en `assets/fonts/OFL.txt` y permite redistribuirla). Se usan los **mismos archivos woff2 variables y los mismos subconjuntos `unicode-range`** que servía Google, así que el renderizado es idéntico. Ahora el sitio hace **cero peticiones a terceros** (verificado).

**M4. Sin redirección HTTP→HTTPS ni configuración de transporte**
- *Riesgo:* si se accede por `http://`, el tráfico puede ser interceptado o modificado (inyección de contenido por redes Wi-Fi públicas o por proveedores de internet).
- *Corrección:* redirección 301 en `.htaccess` (probada) y `upgrade-insecure-requests` en la CSP. **HSTS queda preparado pero desactivado** hasta confirmar HTTPS en producción, como se pidió (guía, paso 6).
- *Requiere el panel:* hay que activar o verificar el certificado SSL en hPanel. Desde acá no se puede comprobar.

### Bajos

**B1. Faltaban las cabeceras `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` y `Cross-Origin-Resource-Policy`.** Se agregaron todas (sección 5).

**B2. Metadatos en los videos.** Incluían fecha y hora exactas de creación y etiquetas del editor (`creation_time`, `encoder`, `Hw`, `te_is_reencode`). Se eliminaron con un *remux* **sin pérdida**: se verificó que los streams de audio y video son idénticos bit a bit (hash SHA-256 de los streams). Las imágenes se revisaron: no tienen GPS ni datos personales; solo EXIF de orientación y resolución, que es inofensivo.

**B3. Sin protección del lado del servidor.** No había nada que impidiera listar directorios ni que bloqueara archivos ocultos o respaldos (`.git`, `.env`, `*.bak`, `*.zip`, `*.sql`, `~`). Se resolvió en `.htaccess`: devuelve 404 (para no confirmar que existen), con `Options -Indexes -MultiViews` y solo `GET`/`HEAD` permitidos (el resto recibe 405).

**B4. Tipo de archivo engañoso.** `sinarplast-portada.png` era en realidad un JPEG. Con `nosniff` conviene que la extensión y el contenido coincidan. Se renombró a `.jpg` (mismos bytes).

### Informativos

| # | Observación | Acción |
|---|---|---|
| I1 | El JavaScript (animación de la línea de tiempo) **no usa** `eval`, `innerHTML`, `document.write` ni datos externos; solo `classList` y `style.height` numérico. No hay riesgo de DOM XSS en el código actual. | Se externalizó tal cual, con `'use strict'` y una guarda contra nulos. Trusted Types impide introducir sinks peligrosos en el futuro. |
| I2 | Los enlaces externos no usan `target="_blank"`, así que el *reverse tabnabbing* **no aplica** hoy. | Se agregó `rel="noopener noreferrer"` como defensa por si alguien agrega `target="_blank"` más adelante. |
| I3 | Destinos de los enlaces: `wa.me/5491138937663` (dominio oficial de WhatsApp), `instagram.com/nexodesign10`, `mailto:nexodesign924@gmail.com`. Todos legítimos y en HTTPS; no hay redirectores intermedios propios. | El enlace de Instagram pasó a su forma canónica `https://www.instagram.com/nexodesign10/`, que evita un salto de redirección. El texto visible no cambió. |
| I4 | El correo y el WhatsApp son públicos y pueden ser recolectados por bots de spam. | Se aceptan: es información comercial que debe ser pública. Ofuscarla dependería de JS y perjudicaría la accesibilidad. |
| I5 | `fondo.jpg` venía en el paquete pero **ninguna página lo usaba** (el fondo real estaba en base64, en mayor resolución). | No se incluye en producción. |
| I6 | No se encontraron comentarios, claves, rutas internas, nombres de usuario ni otra información sensible en el código. | n/a |
| I7 | No hay cookies, `localStorage`, analítica, píxeles de seguimiento ni formularios. | Se mantiene así: no se agregó nada. |

### Problemas funcionales detectados (no son de seguridad)

| # | Problema | Estado |
|---|---|---|
| F1 | Videos en **HEVC (H.265)**: en Chromium de escritorio sin soporte HEVC solo se oía el audio, y el reproductor aparecía como uno de audio. | **Corregido.** Primero se ofrece el HEVC original (Safari y equipos compatibles) y, como respaldo, una versión **H.264** (SSIM 0,998 respecto del original, visualmente indistinguible). Verificado: en Chromium ahora se ve la imagen. |
| F2 | El índice de los MP4 (`moov`) estaba al final del archivo, lo que demoraba el inicio. | **Corregido** (`faststart`). |
| F3 | HTML de 200 KB por las imágenes en base64, sin caché posible. | **Corregido:** ahora pesa 10 KB y los recursos se cachean. |
| F4 | Desbordamiento horizontal de unos 40 px en las tarjetas de precios entre ~821 y ~860 px de ancho (ya existía en el original). | **No se tocó**: arreglarlo es un cambio de diseño. Se informa. |
| F5 | Lighthouse marca contraste de color insuficiente en algunos textos (accesibilidad 95, igual que el original). | **No se tocó**: es parte de la identidad visual. Se informa. |

---

## 3. Lista completa de modificaciones

**Estructura** (`public_html/` es exactamente lo que se sube):

```
public_html/
├── .htaccess                      ← NUEVO: HTTPS, cabeceras, bloqueos, MIME, caché
├── index.html                     ← mismo contenido; sin CSS/JS/base64 en línea
└── assets/
    ├── css/styles.css             ← CSS original + @font-face local + 8 clases utilitarias
    ├── js/main.js                 ← script original externalizado
    ├── fonts/montserrat-*.woff2   ← 5 subconjuntos (sólo se descarga el que se usa) + OFL.txt
    ├── img/logo.jpg               ← antes base64 (favicon y logo, mismos bytes)
    ├── img/fondo-seccion.jpg      ← antes base64 en el CSS (mismos bytes)
    ├── img/sneakpick-portada.jpg  ← sin cambios
    ├── img/sinarplast-portada.jpg ← antes .png (era JPEG), mismos bytes
    └── video/*-hevc.mp4 / *-h264.mp4
```

**index.html**
1. Se agregó `<meta http-equiv="Content-Security-Policy">` como respaldo (misma política que la cabecera, salvo `frame-ancestors`, que no funciona en `<meta>`).
2. Se agregó `<meta name="referrer" content="strict-origin-when-cross-origin">` como respaldo.
3. Se eliminaron `preconnect` y la hoja de Google Fonts. Se agregó `preload` de la fuente latina local, para evitar el salto de diseño (CLS) que provocaba la fuente local sin precarga (detectado con Lighthouse y corregido: CLS 0).
4. Favicon y logo ahora apuntan a `assets/img/logo.jpg`.
5. Los 9 atributos `style=""` se convirtieron en clases (`u-mt20`, `u-w80`, `u-w60`, `u-lead-lg`, `u-mw820`, `u-jc-center`, `u-contact-note`, `u-contact-note-tx`) con valores idénticos.
6. Videos: nuevas rutas y dos `<source>` (HEVC con su cadena de códec exacta y H.264 de respaldo). Los posters, `controls`, `playsinline` y `preload="metadata"` no cambiaron.
7. Enlaces externos: `rel="noopener noreferrer"`; Instagram en su URL canónica.
8. `<script>` en línea → `<script src="assets/js/main.js">`.

**No cambió:** textos, precios ($60.000 / $75.000 + $15.000 / $110.000 + $25.000), colores, tipografía, animaciones, estructura, accesibilidad (`alt`, `aria-label`, `role`) ni el número de WhatsApp o el correo. Comprobado automáticamente: el `innerText` de toda la página es idéntico al original.

---

## 4. Content-Security-Policy aplicada

```
default-src 'none';
script-src 'self';
style-src 'self';
img-src 'self';
font-src 'self';
media-src 'self';
connect-src 'none';
object-src 'none';
frame-src 'none';
worker-src 'none';
manifest-src 'none';
base-uri 'none';
form-action 'none';
frame-ancestors 'none';
upgrade-insecure-requests;
require-trusted-types-for 'script';
trusted-types 'none'
```

| Directiva | Por qué |
|---|---|
| `default-src 'none'` | Se bloquea todo por defecto y solo se habilita lo que la página usa. |
| `script-src 'self'` | Solo `main.js`. **Sin** `unsafe-inline` ni `unsafe-eval`. |
| `style-src 'self'` | Solo `styles.css`. **Sin** `unsafe-inline`: también se bloquean los atributos `style=""` inyectados. El JS ajusta `element.style.height` por CSSOM, que la CSP permite. |
| `img-src` / `font-src` / `media-src 'self'` | Imágenes, fuentes y videos propios. Ya no hace falta `data:`. |
| `connect-src 'none'` | La página no hace `fetch`/XHR/WebSocket. Si hubiera una inyección, no podría exfiltrar datos por esa vía. |
| `object-src 'none'` | Sin plugins (Flash, `<embed>`, `<object>`). |
| `base-uri 'none'` | Impide que un `<base>` inyectado redirija las rutas relativas. |
| `form-action 'none'` | No hay formularios; impide formularios de phishing inyectados. |
| `frame-ancestors 'none'` | Anti-clickjacking. |
| `require-trusted-types-for 'script'` + `trusted-types 'none'` | Defensa moderna contra DOM XSS: en Chromium, Edge y Opera bloquea `innerHTML`, `insertAdjacentHTML`, `script.src`, etc. con cadenas. El código actual no usa ninguno de esos *sinks*. |

---

## 5. Cabeceras HTTP (`.htaccess`)

| Cabecera | Valor | Nota |
|---|---|---|
| Content-Security-Policy | (sección 4) | |
| X-Content-Type-Options | `nosniff` | Se acompaña de `AddType` correctos para css, js, woff2 y mp4. |
| X-Frame-Options | `DENY` | Para navegadores antiguos; los modernos usan `frame-ancestors`. |
| Referrer-Policy | `strict-origin-when-cross-origin` | WhatsApp e Instagram solo ven el dominio, no la ruta. |
| Permissions-Policy | cámara, micrófono, geolocalización, pagos, USB, sensores, etc. desactivados; `fullscreen=(self)` y `picture-in-picture=(self)` | Se mantienen la pantalla completa y PiP de los videos. Sin advertencias en la consola. |
| Cross-Origin-Opener-Policy | `same-origin` | Aísla la ventana de otras pestañas o ventanas emergentes. |
| Cross-Origin-Resource-Policy | `same-origin` | Otros sitios no pueden incrustar tus imágenes ni videos (evita *hotlinking* y algunas fugas por canal lateral). |
| Strict-Transport-Security | **preparado, comentado** | Se activa por etapas (guía, paso 6). Sin `preload`. |

**Cabeceras omitidas a propósito:**
- `X-XSS-Protection`: obsoleta; OWASP recomienda no usarla.
- `Expect-CT`: obsoleta.
- `Feature-Policy`: reemplazada por Permissions-Policy.
- `Cross-Origin-Embedder-Policy`: no aporta nada a este sitio y podría romper recursos.
- `Clear-Site-Data`: no hay datos que limpiar.

---

## 6. Resultados reales de las pruebas

**Entorno:** contenedor Linux con **Apache 2.4.58** (que lee el mismo `.htaccess`, con certificado autofirmado en el puerto 8443), **Chromium 158** vía Playwright y **Lighthouse 12**. Original servido en paralelo para comparar.

> **Limitaciones honestas:** no se probó en **LiteSpeed** (el servidor de Hostinger) ni en el hosting real. Solo se probó en **Chromium**: Firefox y Safari no están disponibles en este entorno, así que la ruta HEVC de Safari no se pudo reproducir. No se hicieron pruebas en dispositivos físicos: el modo móvil es emulado.

### 6.1 Regresión visual y funcional (original vs. endurecido)
Se probaron 3 viewports (1440×900, 820×1180 y 390×844 móvil táctil) × 2 esquemas de color (claro y oscuro) = **6 combinaciones**, en 4 ejecuciones completas.

| Prueba | Resultado |
|---|---|
| Captura de página completa, comparada píxel a píxel | **Idéntica** fuera del área de los videos en las 6 combinaciones. La única diferencia es el reproductor: el original mostraba controles de audio (HEVC no decodificado) y el nuevo muestra el de video con su imagen. En 2 de 24 comparaciones hubo diferencias intermitentes que no se repitieron al volver a ejecutar (en una, el **original** cambió de ancho entre corridas); se atribuyen a la sincronización de la prueba. |
| Texto visible (`innerText`) | Idéntico en las 6 combinaciones. |
| Estilos computados y geometría de ~216 elementos | Idénticos, salvo 2 contenedores `.w` donde Chrome informa `margin:auto` como `0px` en lugar de `160px`, con **posición y tamaño idénticos**: es un artefacto de cómo se reporta el valor. |
| Fuente Montserrat cargada | Sí (`document.fonts.check` verdadero). |
| Animación de la línea de tiempo (estado de `.pg` y `.on` en 4 posiciones de scroll) | Idéntica al original. |
| Videos | Los 2 se reproducen (avanza `currentTime`, `videoWidth` 2648 y 1986). Posters OK. |
| Enlaces | Los 15 `href` revisados; destinos legítimos. |

### 6.2 Consola, CSP y red
| Prueba | Resultado |
|---|---|
| Errores de consola o JS | **0** (en las 6 combinaciones) |
| Violaciones de CSP de la propia página | **0** |
| Hosts contactados | Solo el propio dominio (el original contactaba además `fonts.googleapis.com` y `fonts.gstatic.com`). |
| `ERR_ABORTED` en los MP4 | Es normal: el navegador cancela la descarga después de leer los metadatos (`preload="metadata"`). |

### 6.3 Ataques simulados (se esperaba bloqueo)
| Intento | Resultado |
|---|---|
| Ejecutar `<script>` en línea | **Bloqueado** |
| `eval()`, `new Function()`, `setTimeout("cadena")` desde un script del mismo origen | **Bloqueados** (EvalError / TypeError) |
| Inyectar `<script src="https://evil.example">` | **Bloqueado** (Trusted Types) |
| `insertAdjacentHTML` con HTML | **Bloqueado** (Trusted Types) |
| Atributo `style=""` inyectado | **No se aplica** |
| Imagen externa (canal de exfiltración) | **Bloqueada** |
| `fetch` a un dominio externo | **Bloqueado** |
| Inyectar `<base href>` | **Bloqueado** (`baseURI` sin cambios) |
| Enmarcar el sitio desde otro origen | **Bloqueado** (`frame-ancestors 'none'`) |

### 6.4 Servidor (Apache + `.htaccess`)
- `apache2ctl configtest`: **Syntax OK**.
- `http://` → **301** a `https://`.
- Las 8 cabeceras de seguridad están presentes, también en respuestas 404 y 405 (`always`).
- Con archivos señuelo reales: `/.env`, `/.git/config`, `/index.html.bak`, `/backup.zip`, `/notes.md`, `/index.html~` y `/package.json` → **404**. `/.htaccess` → 403. `/assets/` → **403** (sin listado). `/.well-known/` sigue accesible (necesario para el SSL).
- POST, PUT, DELETE, PATCH, OPTIONS y TRACE → **405**. GET y HEAD → 200.
- Peticiones de rango del video → **206** (el adelantado o *seek* funciona).
- La página de error no muestra la firma del servidor (`ServerSignature Off`).
- La línea de HSTS se probó descomentada (produce la cabecera) y se volvió a comentar.
- `herramientas/verificar-produccion.sh`: **28 OK / 0 fallas** contra el servidor de prueba.

### 6.5 Lighthouse 12 (navegador sin interfaz, mismo equipo)
| | Rendimiento | Accesibilidad | Buenas prácticas | SEO | LCP | CLS | Peso total |
|---|---|---|---|---|---|---|---|
| Original, móvil | 93 | 95 | 100 | 100 | 2,6 s | 0 | 22 MB* |
| **Nuevo, móvil** | **99** | 95 | 100 | 92** | **1,9 s** | **0** | 281 KB |
| Original, escritorio | 100 | 95 | 100 | 100 | 0,7 s | 0,039 | 22 MB* |
| **Nuevo, escritorio** | 100 | 95 | 100 | 92** | **0,5 s** | 0,039 | 281 KB |

\* El servidor de prueba del original no admitía peticiones de rango y descargaba los videos completos; esa columna no es comparable.
\** La baja de SEO es un **artefacto de Lighthouse**: descarga `robots.txt` con `fetch` desde la página, y `connect-src 'none'` lo bloquea. Google y otros buscadores no se ven afectados. Se priorizó la política estricta.

### 6.6 Medios
- Remux HEVC: hash de los streams **idéntico** al original (`eaea9594…` y `b1f23f8f…`); metadatos eliminados.
- H.264 de respaldo: SSIM **0,9977** respecto del HEVC.

### 6.7 Apertura local (`file://`)
Funciona y la CSP de la etiqueta meta no genera violaciones. Chromium muestra un aviso de CORS sobre la **precarga** de la fuente: en `file://` no se puede hacer una petición CORS. La fuente igual se carga desde el CSS. **Por HTTP/HTTPS no aparece** (verificado: consola vacía).

---

## 7. Riesgos residuales

1. **Seguridad de la cuenta de Hostinger, del dominio y del correo.** Es el principal vector real: quien entre a hPanel o a FTP puede reemplazar la página. Mitigación: 2FA, contraseñas únicas y bloqueo del dominio (guía).
2. **No probado en LiteSpeed ni en el hosting real.** LiteSpeed es compatible con estas directivas de Apache, pero no es idéntico. Hay que ejecutar la checklist después de publicar.
3. **Solo se probó en Chromium.** Firefox y Safari no están probados. Trusted Types solo se aplica en navegadores Chromium; en Firefox y Safari la protección descansa en el resto de la CSP (que no usa `unsafe-inline`).
4. **HSTS inactivo** hasta que lo actives. Mientras tanto, la primera visita por `http://` puede ser interceptada antes de la redirección.
5. **Cabecera `Server: LiteSpeed`.** No se puede quitar desde `.htaccess`. Solo revela el tipo de servidor; el riesgo es bajo.
6. **CSP duplicada (cabecera y meta).** Si se cambia una, hay que cambiar la otra. Si se agrega un recurso externo (mapa, chat, analítica), hay que ajustar ambas a conciencia.
7. **Sin reporte de violaciones de CSP**, porque requeriría un servidor que los reciba. Los bloqueos ocurren, pero no te enterás de ellos.
8. **Contacto público:** WhatsApp y correo pueden recibir spam o intentos de suplantación. Es inherente a publicarlos.
9. **Servicios de terceros enlazados** (WhatsApp, Instagram): están fuera de tu control.
10. **Caché de 1 semana para CSS, JS e imágenes:** si cambiás `styles.css` o `main.js`, algunos visitantes recurrentes verán la versión anterior hasta 7 días. Conviene renombrar el archivo (por ejemplo `styles.v2.css`) y actualizar el HTML.
11. **Desbordamiento horizontal (~820–860 px) y contraste de color:** ya existían, no son de seguridad y no se cambiaron por la restricción de diseño.
12. **Espacio en disco:** hay dos copias de cada video (HEVC + H.264, 27 MB en total). Si querés simplificar, podés dejar solo la H.264 (5 MB) quitando la línea `<source … hevc.mp4>`.
