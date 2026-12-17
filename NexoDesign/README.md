# NexoDesign: versión endurecida para producción

| Ruta | Contenido |
|---|---|
| `public_html/` | **Lo único que se sube a Hostinger**: Inicio, `planes/`, `404.html`, `assets/`, más los ocultos `.htaccess` y `.well-known/security.txt`. |
| `INFORME_SEGURIDAD.md` | Auditoría: hallazgos, cambios, CSP, cabeceras, resultados de pruebas y riesgos residuales. |
| `GUIA_PUBLICACION.md` | Pasos en hPanel, permisos, HSTS y checklist después de publicar. |
| `herramientas/verificar-produccion.sh` | Comprueba HTTPS, cabeceras, bloqueos y métodos del sitio publicado. |
| `herramientas/pruebas/` | Scripts usados en la auditoría (generación y pruebas con Playwright). Se conservan como referencia; no se publican. |

El diseño, los textos, los precios y las animaciones son los originales. Solo cambió la forma de entregar los recursos.
