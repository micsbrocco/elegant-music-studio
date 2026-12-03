const crypto = require('crypto');

// Links de video de Bunny Stream que vencen ("embed view token authentication").
// Si en Bunny está activada la opción Token authentication, el reproductor solo
// abre el video con un token válido y sin vencer. El token se arma con la clave
// de seguridad de la biblioteca (BUNNY_TOKEN_KEY), el ID del video y la fecha de
// vencimiento: SHA256_HEX(clave + idVideo + vencimiento).
// Así, aunque un alumno copie el link y lo comparta, deja de andar en unas horas.
// Sin BUNNY_TOKEN_KEY configurada, los links se devuelven tal cual (YouTube, local).

const HORAS_VALIDEZ = 6;
const PATRON_BUNNY = /^https:\/\/(iframe|player)\.mediadelivery\.net\/embed\/(\d+)\/([0-9a-f-]+)/i;

// Saca token y vencimiento de un link de Bunny (lo que se guarda en la base es el link limpio)
function limpiarUrlVideo(url) {
  if (!url) return url;
  try {
    const u = new URL(url);
    if (!/mediadelivery\.net$/i.test(u.hostname)) return url;
    u.searchParams.delete('token');
    u.searchParams.delete('expires');
    return u.toString();
  } catch {
    return url;
  }
}

// Devuelve el link con token y vencimiento para mostrarlo en la página
function firmarUrlVideo(url) {
  const clave = process.env.BUNNY_TOKEN_KEY;
  if (!clave || !url) return url;
  const limpio = limpiarUrlVideo(url);
  const coincide = limpio.match(PATRON_BUNNY);
  if (!coincide) return url;
  const idVideo = coincide[3];
  const vence = Math.floor(Date.now() / 1000) + HORAS_VALIDEZ * 3600;
  const token = crypto.createHash('sha256').update(`${clave}${idVideo}${vence}`).digest('hex');
  const u = new URL(limpio);
  u.searchParams.set('token', token);
  u.searchParams.set('expires', String(vence));
  return u.toString();
}

module.exports = { firmarUrlVideo, limpiarUrlVideo };
