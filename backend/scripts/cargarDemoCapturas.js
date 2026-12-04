/* ============================================================
 * Carga una ALUMNA DE DEMOSTRACIÓN para sacar las capturas del manual
 * con los cursos reales (portadas y videos de Bunny incluidos).
 *
 *   Alumna:      Julieta Sosa
 *   Correo:      julieta.sosa@prueba.elegant.com
 *   Contraseña:  la misma de los datos de prueba (ver cargarDatosPrueba.js)
 *
 * Uso (desde la carpeta backend):
 *   node scripts/cargarDemoCapturas.js
 *       → solo lista los cursos publicados con su número (no cambia nada)
 *   node scripts/cargarDemoCapturas.js --cursos=12,15,18
 *       → muestra qué va a cargar (no cambia nada)
 *   node scripts/cargarDemoCapturas.js --cursos=12,15,18 --confirmar
 *       → lo carga
 *
 * Con los cursos elegidos, en ese orden:
 *   1.º curso: completado al 100 % (para el certificado), con 2 preguntas
 *              respondidas por el instructor.
 *   2.º curso: avance parcial (40 %), con 1 pregunta respondida y 1 sin responder.
 *   3.º curso en adelante: comprados y sin empezar.
 * Cada curso queda como una compra aprobada (aparece en Historial de compras
 * y en las ventas del panel). Además marca el último curso como favorito.
 *
 * Para borrar todo esto después:   node scripts/borrarDemoCapturas.js
 * No toca ningún otro usuario ni curso.
 * ============================================================ */
require('dotenv').config();
const bcrypt = require('bcrypt');
const prisma = require('../src/config/prisma');

const EMAIL = 'julieta.sosa@prueba.elegant.com';
const PASSWORD = 'Prueba123!';
const PREFIJO_OPERACION = 'DEMO-';
const DIA = 24 * 60 * 60 * 1000;
const haceDias = (dias, horas = 0) => new Date(Date.now() - dias * DIA - horas * 60 * 60 * 1000);

// Textos de las preguntas: se pueden cambiar libremente antes de correr el script.
// {clase} se reemplaza por el nombre de la clase donde se hace la pregunta.
const PREGUNTAS_CURSO_COMPLETO = [
  {
    texto: 'Hola! En la clase "{clase}", ¿esto mismo se puede aplicar si trabajo con auriculares en vez de monitores?',
    respuesta: '¡Hola Julieta! Sí, se puede. Con auriculares conviene chequear la mezcla cada tanto en otro equipo (el celular o el auto) para compensar, pero el procedimiento es el mismo.',
  },
  {
    texto: '¿Me podrías recomendar algún ejercicio para practicar lo que vimos en "{clase}"?',
    respuesta: 'Claro. Tomá un tema que te guste, repetí el ejercicio de la clase sobre ese material y compará el antes y el después. Si querés, contame cómo te fue y lo vemos.',
  },
];
const PREGUNTAS_CURSO_EN_PROGRESO = [
  {
    texto: 'En "{clase}" no me quedó claro un paso, ¿lo podrías explicar de nuevo con otro ejemplo?',
    respuesta: '¡Hola! Sí, te dejo otro ejemplo: hacé el mismo procedimiento pero de a una pista por vez, así se escucha mejor la diferencia. En el módulo siguiente lo volvemos a usar.',
  },
  {
    texto: '¿Los archivos de la clase "{clase}" se pueden abrir con cualquier programa?',
    respuesta: null, // queda sin responder, para mostrar una pregunta pendiente
  },
];

function argumento(nombre) {
  const a = process.argv.find((x) => x.startsWith(`--${nombre}=`));
  return a ? a.split('=')[1] : null;
}

// Clases visibles del curso, en el orden en que las ve el alumno
async function clasesDelCurso(idCurso) {
  const modulos = await prisma.modulo.findMany({
    where: { idCurso },
    orderBy: { orden: 'asc' },
    include: { contenidos: { where: { visible: true }, orderBy: { orden: 'asc' }, select: { id: true, titulo: true, tipo: true } } },
  });
  return modulos.flatMap((m) => m.contenidos);
}

// Quién responde las preguntas: el primer instructor visible del curso o, si no hay, el creador
async function respondedor(curso) {
  const colaborador = await prisma.cursoColaborador.findFirst({
    where: { idCurso: curso.id, visible: true },
    orderBy: { orden: 'asc' },
    select: { idUsuario: true },
  });
  return colaborador?.idUsuario ?? curso.idAdminCreador;
}

async function listarCursos() {
  const cursos = await prisma.curso.findMany({
    where: { estado: 'activo' },
    orderBy: { id: 'asc' },
    select: { id: true, titulo: true, imagenPortada: true },
  });
  console.log('Cursos publicados (número · título · clases · videos · portada):');
  for (const c of cursos) {
    const clases = await clasesDelCurso(c.id);
    const videos = await prisma.contenido.count({ where: { modulo: { idCurso: c.id }, visible: true, urlVideo: { not: null } } });
    console.log(`  ${c.id} · ${c.titulo} · ${clases.length} clases · ${videos} videos · ${c.imagenPortada ? 'con portada' : 'sin portada'}`);
  }
  console.log('\nElegí los cursos y corré, por ejemplo:');
  console.log('  node scripts/cargarDemoCapturas.js --cursos=ID1,ID2,ID3');
}

async function main() {
  const lista = argumento('cursos');
  if (!lista) return listarCursos();

  const partes = lista.split(',').map((x) => x.trim());
  const ids = partes.map((x) => Number(x));
  if (partes.length === 0 || ids.some((n) => !Number.isInteger(n) || n <= 0)) {
    console.log(`"--cursos=${lista}" no es válido: poné los números de los cursos separados por coma, por ejemplo --cursos=20,19,18`);
    return;
  }
  const confirmar = process.argv.includes('--confirmar');

  if (await prisma.usuario.findUnique({ where: { email: EMAIL } })) {
    console.log(`Ya existe ${EMAIL}. Si querés cargarla de nuevo, primero corré: node scripts/borrarDemoCapturas.js`);
    return;
  }

  const cursos = [];
  for (const id of ids) {
    const curso = await prisma.curso.findUnique({ where: { id } });
    if (!curso) throw new Error(`No existe el curso ${id}`);
    const clases = await clasesDelCurso(id);
    if (clases.length === 0) throw new Error(`El curso ${id} (${curso.titulo}) no tiene clases visibles`);
    cursos.push({ ...curso, clases });
  }

  console.log(`Alumna: Julieta Sosa <${EMAIL}>`);
  cursos.forEach((c, i) => {
    const plan = i === 0 ? 'completo 100 % + 2 preguntas respondidas'
      : i === 1 ? 'avance 40 % + 1 pregunta respondida y 1 pendiente'
        : 'comprado, sin empezar';
    console.log(`  ${c.id} · ${c.titulo} (${c.clases.length} clases) → ${plan}`);
  });
  if (!confirmar) {
    console.log('\nNo se cambió nada. Para cargarlo, agregá --confirmar al final.');
    return;
  }

  const alumna = await prisma.usuario.create({
    data: {
      nombre: 'Julieta',
      apellido: 'Sosa',
      email: EMAIL,
      password: await bcrypt.hash(PASSWORD, 10),
      rol: 'alumno',
      emailVerificado: true,
      fechaRegistro: haceDias(45),
      ultimaActividad: new Date(),
    },
  });

  for (const [i, curso] of cursos.entries()) {
    const diasCompra = 40 - i * 12;
    const fechaCompra = haceDias(Math.max(diasCompra, 2), 3);
    const idOperacion = `${PREFIJO_OPERACION}${alumna.id}-${curso.id}`;
    const total = Number(curso.precio);
    const comision = Math.round(total * 0.0761 * 100) / 100;

    await prisma.operacionPago.create({
      data: {
        idExterno: idOperacion,
        idUsuario: alumna.id,
        estado: 'aprobado',
        montoTotal: total,
        comision,
        neto: Math.round((total - comision) * 100) / 100,
        medioPago: 'visa',
        tipoMedio: 'credit_card',
        cuotas: 1,
        fechaAprobacion: fechaCompra,
        fechaAcreditacion: fechaCompra,
      },
    });

    const avance = i === 0 ? 1 : i === 1 ? 0.4 : 0;
    const completadas = Math.round(curso.clases.length * avance);
    const inscripcion = await prisma.inscripcion.create({
      data: {
        idUsuario: alumna.id,
        idCurso: curso.id,
        fechaInscripcion: fechaCompra,
        completado: completadas === curso.clases.length,
        pago: {
          create: { monto: curso.precio, estado: 'aprobado', metodo: 'mercadopago', fechaPago: fechaCompra, idTransaccionExterna: idOperacion },
        },
      },
    });

    if (completadas > 0) {
      const inicio = fechaCompra.getTime();
      const fin = Date.now() - 2 * 60 * 60 * 1000;
      await prisma.progreso.createMany({
        data: curso.clases.slice(0, completadas).map((clase, k) => ({
          idInscripcion: inscripcion.id,
          idContenido: clase.id,
          completado: true,
          fecha: new Date(inicio + ((fin - inicio) * (k + 1)) / (completadas + 1)),
        })),
      });
    }

    // Preguntas al instructor, en clases ya vistas
    const preguntas = i === 0 ? PREGUNTAS_CURSO_COMPLETO : i === 1 ? PREGUNTAS_CURSO_EN_PROGRESO : [];
    const vistas = curso.clases.slice(0, Math.max(completadas, 1));
    const idRespondedor = preguntas.length ? await respondedor(curso) : null;
    for (const [k, p] of preguntas.entries()) {
      const clase = vistas[Math.min(vistas.length - 1, Math.floor(((k + 1) * vistas.length) / (preguntas.length + 1)))];
      const creadaEn = haceDias(Math.max(diasCompra - 5 - k * 6, 1), 5);
      await prisma.consultaClase.create({
        data: {
          idContenido: clase.id,
          idCurso: curso.id,
          idAlumno: alumna.id,
          texto: p.texto.replace('{clase}', clase.titulo),
          creadaEn,
          respuesta: p.respuesta,
          respondidaEn: p.respuesta ? new Date(creadaEn.getTime() + 20 * 60 * 60 * 1000) : null,
          idRespondedor: p.respuesta ? idRespondedor : null,
          respuestaVista: Boolean(p.respuesta) && k === 0,
        },
      });
    }
  }

  await prisma.favorito.create({ data: { idUsuario: alumna.id, idCurso: cursos[cursos.length - 1].id } });

  console.log('\nListo. Ingresá con julieta.sosa@prueba.elegant.com y la contraseña de los datos de prueba.');
  console.log('El certificado del primer curso se genera al presionar "Descargar certificado".');
}

main()
  .catch((error) => {
    console.error('Error al cargar la alumna de demostración:', error.message || error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
