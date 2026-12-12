// Cuenta lo que todavía se está cargando (modelos y objetos .glb) para esperar antes de mostrar la escena.
let pendientes = 0, total = 0;
export const cargaIni = () => { pendientes++; total++; };
export const cargaFin = () => { pendientes = Math.max(0, pendientes - 1); };
export const cargaEstado = () => ({ pendientes, total });
// Espera a que no quede nada cargando (tres chequeos seguidos, por si un modelo pide otro). onProg(hechos, total) para la barra.
export function esperarCarga(onProg, maxMs = 30000) {
  return new Promise((res) => {
    let quietos = 0; const t0 = performance.now();
    const t = setInterval(() => {
      onProg?.(total - pendientes, total);
      if (pendientes === 0) quietos++; else quietos = 0;
      if (quietos >= 3 || performance.now() - t0 > maxMs) { clearInterval(t); res(); }
    }, 100);
  });
}
