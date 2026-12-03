/* ============================================================
 * Borra definitivamente los cursos y usuarios de prueba informales
 * (asdasd, usuario@usuario.com, etc.) que quedaron en la base.
 *
 * Uso (desde la carpeta backend):
 *   node scripts/borrarCursosInformales.js             -> solo MUESTRA qué borraría
 *   node scripts/borrarCursosInformales.js --confirmar -> los borra
 *   ... --vaciar-notificaciones -> además vacía TODAS las notificaciones
 *                                  de la campana (para arrancar de cero)
 *
 * Por seguridad, si un curso o un usuario tiene alguna compra con pago
 * aprobado, no lo borra: lo avisa. Para borrarlo igual agregá --forzar.
 * Editá las listas TITULOS y EMAILS si querés conservar o sumar alguno.
 * ============================================================ */
require('dotenv').config();
const prisma = require('../src/config/prisma');
const { borrarCursoDefinitivo, whereAvisosDelCurso } = require('../src/utils/borrarCurso');

const TITULOS = [
  'asdasd',
  'ASDASD',
  'Creado por Instructor',
  'Dormir bien',
  'Teoría Musical',
  'Mix & Mastering',
  'Crea tu estudio musical desde cero',
  'Beatmaking de trap y hip hop',
  'Grabación de Batería',
  'Micrófonos. Cual y como utilizarlo',
  'Tipos de Microfonos: Como y cual utilizar',
  'Alfajores Panflin',
];

const EMAILS = [
  'usuario@usuario.com',
];

const confirmar = process.argv.includes('--confirmar');
const forzar = process.argv.includes('--forzar');
const vaciarNotificaciones = process.argv.includes('--vaciar-notificaciones');

async function borrarCursos() {
  const cursos = await prisma.curso.findMany({
    where: { titulo: { in: TITULOS } },
    select: { id: true, titulo: true, estado: true },
  });

  for (const curso of cursos) {
    const ventas = await prisma.pago.count({
      where: { estado: 'aprobado', inscripcion: { idCurso: curso.id, esVistaPrevia: false } },
    });
    const inscriptos = await prisma.inscripcion.count({ where: { idCurso: curso.id } });
    const detalle = `curso "${curso.titulo}" (id ${curso.id}, ${curso.estado}, ${inscriptos} inscripción(es), ${ventas} venta(s))`;

    if (ventas > 0 && !forzar) {
      console.log(`• ${detalle}: tiene ventas, no se borra (usá --forzar).`);
      continue;
    }
    if (!confirmar) {
      const avisos = await prisma.notificacion.count({ where: whereAvisosDelCurso(curso.id, curso.titulo) });
      console.log(`• Se borraría el ${detalle} y ${avisos} notificación(es) sobre él`);
      continue;
    }
    await prisma.consultaClase.deleteMany({ where: { idCurso: curso.id } });
    await prisma.mensajeRevision.deleteMany({ where: { idCurso: curso.id } });
    // Son datos de prueba: sus avisos de la campana tampoco tienen que quedar
    await prisma.notificacion.deleteMany({ where: whereAvisosDelCurso(curso.id, curso.titulo) });
    await borrarCursoDefinitivo(curso.id);
    console.log(`✓ Borrado el ${detalle}`);
  }

  const faltan = TITULOS.filter((t) => !cursos.some((c) => c.titulo === t));
  if (faltan.length) console.log(`  Cursos no encontrados: ${faltan.join(' | ')}`);
}

async function borrarUsuarios() {
  const usuarios = await prisma.usuario.findMany({
    where: { email: { in: EMAILS } },
    select: { id: true, nombre: true, apellido: true, email: true, rol: true },
  });

  for (const u of usuarios) {
    const detalle = `usuario ${u.nombre} ${u.apellido} <${u.email}> (${u.rol})`;
    const cursosCreados = await prisma.curso.count({ where: { idAdminCreador: u.id } });
    if (cursosCreados > 0) {
      console.log(`• ${detalle}: creó ${cursosCreados} curso(s); borralos primero (sumalos a TITULOS).`);
      continue;
    }
    const inscripciones = await prisma.inscripcion.findMany({ where: { idUsuario: u.id }, select: { id: true } });
    const ids = inscripciones.map((i) => i.id);
    const compras = await prisma.pago.count({ where: { estado: 'aprobado', idInscripcion: { in: ids } } });
    if (compras > 0 && !forzar) {
      console.log(`• ${detalle}: tiene ${compras} compra(s), no se borra (usá --forzar).`);
      continue;
    }
    // Avisos que otros recibieron sobre este usuario ("Nombre · Curso", "Nombre compró ...")
    const nombre = `${u.nombre} ${u.apellido}`;
    const whereAvisos = { OR: [{ mensaje: { startsWith: `${nombre} · ` } }, { mensaje: { startsWith: `${nombre} compró ` } }] };
    if (!confirmar) {
      const avisos = await prisma.notificacion.count({ where: whereAvisos });
      console.log(`• Se borraría el ${detalle} (${ids.length} inscripción(es)) y ${avisos} notificación(es) sobre él`);
      continue;
    }
    // Notificaciones, sesiones y consultas propias se borran en cascada;
    // el historial de instructores y los pedidos de arrepentimiento quedan sin usuario.
    await prisma.$transaction([
      prisma.respuestaPregunta.deleteMany({ where: { idUsuario: u.id } }),
      prisma.certificado.deleteMany({ where: { idInscripcion: { in: ids } } }),
      prisma.pago.deleteMany({ where: { idInscripcion: { in: ids } } }),
      prisma.progreso.deleteMany({ where: { idInscripcion: { in: ids } } }),
      prisma.inscripcion.deleteMany({ where: { id: { in: ids } } }),
      prisma.carritoItem.deleteMany({ where: { idUsuario: u.id } }),
      prisma.favorito.deleteMany({ where: { idUsuario: u.id } }),
      prisma.cursoColaborador.deleteMany({ where: { idUsuario: u.id } }),
      prisma.notificacion.deleteMany({ where: whereAvisos }),
      prisma.usuario.delete({ where: { id: u.id } }),
    ]);
    console.log(`✓ Borrado el ${detalle}`);
  }

  const faltan = EMAILS.filter((e) => !usuarios.some((u) => u.email === e));
  if (faltan.length) console.log(`  Usuarios no encontrados: ${faltan.join(' | ')}`);
}

async function main() {
  if (!confirmar) console.log('MODO PRUEBA: no se borra nada. Agregá --confirmar para borrar.\n');
  await borrarCursos();
  console.log('');
  await borrarUsuarios();

  if (vaciarNotificaciones) {
    console.log('');
    const total = await prisma.notificacion.count();
    if (!confirmar) {
      console.log(`• Se vaciarían las ${total} notificaciones de la campana`);
    } else {
      await prisma.notificacion.deleteMany({});
      console.log(`✓ Campana vaciada: ${total} notificación(es) borradas`);
    }
  }
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
