/*
 * NexoDesign: animación de la línea de tiempo de la sección "Cómo trabajamos".
 * Mismo comportamiento que el script en línea original; movido a un archivo
 * externo para poder usar una Content-Security-Policy sin 'unsafe-inline'.
 * No usa innerHTML, eval ni datos externos: sólo lee posiciones del DOM,
 * alterna clases y ajusta una altura numérica calculada localmente.
 */
(function () {
  'use strict';

  var tl = document.querySelector('.tl');
  if (!tl) return;
  var pg = tl.querySelector('.pg');
  if (!pg) return;
  var sp = Array.prototype.slice.call(tl.querySelectorAll('.sp'));
  tl.classList.add('act');

  function u() {
    var r = tl.getBoundingClientRect();
    var h = window.innerHeight;
    var p = Math.min(Math.max((h * 0.6 - r.top) / r.height, 0), 1);
    pg.style.height = (p * 100) + '%';
    sp.forEach(function (s) {
      s.classList.toggle('on', s.getBoundingClientRect().top < h * 0.65);
    });
  }

  window.addEventListener('scroll', u, { passive: true });
  window.addEventListener('resize', u);
  u();
})();
