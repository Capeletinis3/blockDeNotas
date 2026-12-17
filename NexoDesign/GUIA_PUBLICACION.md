# NexoDesign: guía de publicación segura en Hostinger

Lo que sigue se divide en **(A) lo que ya está resuelto en el código** y **(B) lo que tenés que hacer vos en el panel de Hostinger (hPanel)**. Nada de lo del punto B se pudo comprobar desde acá: verificalo con la checklist del final.

---

## A. Lo que ya resuelve el código (`public_html/`)

| Medida | Dónde |
|---|---|
| Content-Security-Policy y las demás cabeceras de seguridad | `.htaccess` (+ `<meta>` de respaldo en `index.html`) |
| Redirección HTTP → HTTPS (301) | `.htaccess` |
| Sin listado de directorios (`Options -Indexes`) | `.htaccess` |
| Solo GET y HEAD (el resto recibe 405) | `.htaccess` |
| 404 para archivos ocultos, respaldos, comprimidos, configuración | `.htaccess` |
| Sin firma de servidor en páginas de error, sin `X-Powered-By` | `.htaccess` |
| Tipos MIME correctos y caché | `.htaccess` |
| Fuentes locales, sin terceros, sin JS ni CSS en línea | `index.html`, `assets/` |

### Compatibilidad con Hostinger
- Los planes de **hosting compartido y Cloud** de Hostinger usan el servidor **LiteSpeed**, que lee archivos `.htaccess` y es compatible con las directivas usadas (`mod_rewrite`, `mod_headers`, `Options`, `AddType`). Así lo indica la documentación pública de Hostinger. **Confirmá en hPanel que tu plan sea uno de esos.**
- En un **VPS**, el `.htaccess` solo funciona si instalaste Apache u OpenLiteSpeed con `AllowOverride` habilitado. Con Nginx no se aplica y habría que traducir la configuración.
- El **Constructor de sitios web (Website Builder)** de Hostinger **no** admite `.htaccess` ni subir archivos así. Esta configuración requiere hosting web tradicional.
- Si activás la **CDN de Hostinger**, después verificá que las cabeceras sigan llegando (checklist).

---

## B. Pasos de publicación

### Paso 1: Asegurá la cuenta (antes de subir nada)
1. hPanel → tu perfil → **Seguridad** → activá la **autenticación en dos pasos (2FA)**.
2. Usá una contraseña única para Hostinger y otra para el correo `nexodesign924@gmail.com` (también con 2FA). Quien controla ese correo puede recuperar la cuenta.
3. **Dominios** → tu dominio → verificá que esté activo el **bloqueo de transferencia** (*domain lock*) y la protección de privacidad WHOIS, si tu dominio la admite.

### Paso 2: Activá el SSL
1. hPanel → **Sitios web** → tu sitio → **Seguridad → SSL**.
2. Instalá o verificá el certificado gratuito para el dominio **y para `www`**.
3. Esperá a que figure **Activo** y abrí `https://tudominio` en el navegador: tiene que verse el candado, sin advertencias.

> No sigas al paso 6 (HSTS) hasta que esto funcione en el dominio **y** en `www`.

### Paso 3: Limpiá `public_html`
1. hPanel → **Administrador de archivos** → `public_html`.
2. Borrá los archivos de ejemplo que deja Hostinger (por ejemplo `default.php` o un `index.php` de bienvenida). Si quedara un `index.php`, podría tener prioridad o agregar superficie de ataque.
3. Si ya había un `.htaccess`, **descargalo como respaldo a tu computadora** (no lo dejes en el servidor como `.htaccess.bak`) y revisá si tenía algo que debas conservar.

### Paso 4: Subí los archivos
Subí **el contenido** de la carpeta `public_html/` de este proyecto (no la carpeta en sí) a `public_html` del servidor:

```
.htaccess          ← archivo oculto: activá "mostrar archivos ocultos"
.well-known/       ← carpeta oculta, contiene security.txt
404.html
index.html
planes/            ← la página de planes (planes/index.html)
assets/            ← completa, con sus subcarpetas
```

> El sitio tiene que quedar en la **raíz** del dominio (directamente en `public_html`), no en una subcarpeta: la página 404 usa rutas absolutas.

- Por el **Administrador de archivos**: subí un .zip con ese contenido y usá "Extraer". Después **borrá el .zip** del servidor (igual el `.htaccess` lo bloquea con 404, pero no conviene dejarlo).
- Por **FTP**: usá **FTPS (FTP con TLS explícito)**, o **SFTP** si tu plan tiene SSH. Evitá el FTP sin cifrar.
- **No subas** `INFORME_SEGURIDAD.md`, `GUIA_PUBLICACION.md`, `README.md` ni la carpeta `herramientas/`.

### Paso 5: Permisos de archivos
En el Administrador de archivos (clic derecho → Permisos) o por SSH:

| Elemento | Permiso |
|---|---|
| Carpetas (`public_html`, `assets`, `assets/*`) | **755** |
| Archivos (`index.html`, `.htaccess`, css, js, fuentes, imágenes, videos) | **644** |

Nunca uses 777. Por SSH:

```bash
find ~/public_html -type d -exec chmod 755 {} \;
```

```bash
find ~/public_html -type f -exec chmod 644 {} \;
```

### Paso 6: HSTS (solo después de confirmar HTTPS)
1. Confirmá que `https://tudominio` y `https://www.tudominio` funcionan sin advertencias, y que `http://` redirige.
2. En `.htaccess`, descomentá **solo** la línea de prueba (quitá el `#`):
   ```
   Header always set Strict-Transport-Security "max-age=300"
   ```
3. Usá el sitio unos días. Si todo anda bien, reemplazala por la definitiva:
   ```
   Header always set Strict-Transport-Security "max-age=31536000"
   ```
4. **No agregues `includeSubDomains` ni `preload`** sin decidirlo antes: `preload` es muy difícil de revertir y obliga a que **todos** los subdominios tengan HTTPS para siempre.

> Una vez activo, si el certificado se vence o falla, los visitantes **no podrán** saltear la advertencia del navegador. Revisá que la renovación automática del SSL esté activa en hPanel.

### Paso 7: "Forzar HTTPS" en hPanel (opcional)
El `.htaccess` ya redirige. Si además activás **Forzar HTTPS** en hPanel → SSL, no hay conflicto. Elegí una sola opción si notás redirecciones dobles.

### Paso 8: DNS (recomendado)
- Si tu DNS lo permite, creá un registro **CAA** que autorice solo a la autoridad certificadora que emite tu SSL. Antes, consultá en hPanel cuál es: si ponés la equivocada, el certificado no se va a poder renovar.

### Alternativa: publicar como app Node.js (conector de Hostinger)
Si el dominio se publica con el conector de Hostinger (sitios "headless"), el sitio corre como **app Node.js** y Hostinger **no aplica el `.htaccess`**. Para ese caso está `servidor-node/server.js`: un servidor sin dependencias externas que reproduce las mismas reglas (cabeceras, CSP con Trusted Types, solo GET/HEAD, 404 para ocultos y respaldos, redirección a https, página 404 y caché).
- Armá el paquete con `bash herramientas/empaquetar-node.sh`: deja `package.json` y `server.js` en la raíz y el sitio en `public/`, sin el `.htaccess`.
- Configuración de compilación: Node 22, `npm`, script de compilación `build` (comprueba que estén todas las páginas) y arranque con `npm start`.
- HSTS sigue apagado. Se activa con la variable de entorno `HSTS` (`max-age=300` primero, `max-age=31536000` después) y solo cuando HTTPS esté confirmado.
- Después de publicar, corré igual `herramientas/verificar-produccion.sh` contra el dominio.

---

## C. Checklist después de publicar

Marcá cada punto **después de comprobarlo**, no antes.

**Automática (desde cualquier computadora con bash y curl):**
```bash
bash herramientas/verificar-produccion.sh tudominio.com
```
Tiene que terminar en `0 fallas`. Repetilo con `www.tudominio.com`.

**HTTPS**
- [ ] `https://tudominio` y `https://www.tudominio` muestran el candado, sin advertencias.
- [ ] `http://tudominio` redirige (301) a `https://`.
- [ ] [SSL Labs](https://www.ssllabs.com/ssltest/): nota A o superior.

**Cabeceras**
- [ ] [Mozilla HTTP Observatory](https://developer.mozilla.org/en-US/observatory) y [securityheaders.com](https://securityheaders.com): CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy, COOP y CORP presentes.
- [ ] [CSP Evaluator](https://csp-evaluator.withgoogle.com/): sin hallazgos de severidad alta.
- [ ] HSTS activo (después del paso 6).

**Funcionamiento (en Chrome, Firefox y Safari; celular y computadora)**
- [ ] Consola del navegador (F12 → Consola) sin errores ni avisos de CSP.
- [ ] F12 → Red: todas las peticiones van a tu dominio; ninguna a `googleapis`/`gstatic` u otros.
- [ ] La tipografía es Montserrat (igual que antes).
- [ ] Logo, favicon, fondo de las secciones oscuras y posters de los videos se ven bien.
- [ ] Los **dos videos** se reproducen **con imagen y sonido**, se pueden adelantar y pasar a pantalla completa.
- [ ] La línea de tiempo de "Cómo trabajamos" se va completando al hacer scroll.
- [ ] El menú lleva a cada sección; los botones "Hablemos" y "Ver proyectos" funcionan.
- [ ] Los 3 botones de planes abren WhatsApp con el mensaje correspondiente; el botón WhatsApp, el correo y el Instagram abren su destino correcto.
- [ ] Las preguntas frecuentes se despliegan.
- [ ] Modo claro y oscuro del sistema se ven igual que antes.

**Páginas y archivos nuevos**
- [ ] `https://tudominio/planes/` carga, y los enlaces "Ver planes" de Inicio llevan a la sección correcta.
- [ ] `https://tudominio/cualquier-cosa` muestra la página "Página no encontrada" de Nexo Design, no la del hosting.
- [ ] `https://tudominio/.well-known/security.txt` muestra el contacto. **Anotá en el calendario renovar su fecha `Expires` antes del 01/12/2027.**

**Exposición**
- [ ] `https://tudominio/assets/` responde 403 o 404 (sin listado).
- [ ] `https://tudominio/.htaccess` responde 403 o 404.
- [ ] En `public_html` del servidor no quedaron `.zip`, respaldos, `.md` ni archivos de ejemplo de Hostinger.
- [ ] Permisos: 755 en carpetas y 644 en archivos.
- [ ] 2FA activo en Hostinger y en el correo.

**Mantenimiento**
- [ ] Si cambiás CSS o JS, renombrá el archivo (por ejemplo `styles.v2.css`) y actualizá `index.html` (caché de 7 días).
- [ ] Si agregás un recurso externo (mapa, chat, analítica), actualizá la CSP **en `.htaccess` y en la `<meta>`** y volvé a ejecutar esta checklist. Una herramienta de analítica implica tratamiento de datos: requiere aviso de privacidad.
- [ ] Revisá cada tanto que el SSL se renueve solo.
