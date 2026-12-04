/* ============================================================
 * Borra la ALUMNA DE DEMOSTRACIÓN que cargó scripts/cargarDemoCapturas.js
 * (julieta.sosa@prueba.elegant.com) con todo lo suyo: compras, progreso,
 * preguntas, favoritos, carrito, notificaciones, sesiones y certificados
 * (también el PDF guardado en Supabase). No toca nada más.
 *
 * Uso (desde la carpeta backend):
 *   node scripts/borrarDemoCapturas.js              → muestra qué va a borrar
 *   node scripts/borrarDemoCapturas.js --confirmar  → lo borra
 * ============================================================ */
require('dotenv').config();
const prisma = require('../src/config/prisma');
const supabase = require('../src/config/supabase');

const EMAIL = 'julieta.sosa@prueba.elegant.com';

async function main() {
  const alumna = await prisma.usuario.findUnique({ where: { email: EMAIL }, select: { id: true } });
  if (!alumna) {
    console.log('No hay alumna de demostración para borrar.');
    return;
  }

  const inscripciones = await prisma.inscripcion.findMany({
    where: { idUsuario: alumna.id },
    select: { id: true, certificado: { select: { urlPdf: true } } },
  });
  const ids = inscripciones.map((i) => i.id);
  const pdfs = inscripciones
    .map((i) => i.certificado?.urlPdf)
    .filter((u) => u && !u.startsWith('http'));
  const consultas = await prisma.consultaClase.count({ where: { idAlumno: alumna.id } });

  console.log(`Se van a borrar: la alumna ${EMAIL}, ${ids.length} compras, ${consultas} preguntas y ${pdfs.length} certificados.`);
  if (!process.argv.includes('--confirmar')) {
    console.log('No se borró nada. Para borrarlo, agregá --confirmar al final.');
    return;
  }

  await prisma.$transaction([
    prisma.certificado.deleteMany({ where: { idInscripcion: { in: ids } } }),
    prisma.pago.deleteMany({ where: { idInscripcion: { in: ids } } }),
    prisma.progreso.deleteMany({ where: { idInscripcion: { in: ids } } }),
    prisma.inscripcion.deleteMany({ where: { id: { in: ids } } }),
    prisma.operacionPago.deleteMany({ where: { idUsuario: alumna.id } }),
    prisma.solicitudArrepentimiento.deleteMany({ where: { idUsuario: alumna.id } }),
    prisma.consultaClase.deleteMany({ where: { idAlumno: alumna.id } }),
    prisma.respuestaPregunta.deleteMany({ where: { idUsuario: alumna.id } }),
    prisma.carritoItem.deleteMany({ where: { idUsuario: alumna.id } }),
    prisma.favorito.deleteMany({ where: { idUsuario: alumna.id } }),
    prisma.notificacion.deleteMany({ where: { idUsuario: alumna.id } }),
    prisma.sesionUsuario.deleteMany({ where: { idUsuario: alumna.id } }),
    prisma.usuario.delete({ where: { id: alumna.id } }),
  ]);

  if (pdfs.length) {
    const { error } = await supabase.storage.from('certificados').remove(pdfs);
    if (error) console.log('Aviso: no se pudieron borrar los PDF de los certificados:', error.message);
  }

  console.log('Listo, alumna de demostración borrada.');
}

main()
  .catch((error) => {
    console.error('Error al borrar la alumna de demostración:', error.message || error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
