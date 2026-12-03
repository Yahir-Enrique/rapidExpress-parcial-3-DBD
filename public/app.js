const API = '/api';
const DEPTOS = ['San Miguel', 'Morazán', 'La Unión', 'Usulután', 'San Salvador', 'Santa Ana'];
const ESTADOS_ENVIO = ['pendiente', 'en_ruta', 'entregado', 'devuelto'];
const NOMBRE_ESTADO = { pendiente: 'Pendientes', en_ruta: 'En ruta', entregado: 'Entregados', devuelto: 'Devueltos' };

const contenido = document.getElementById('contenido');
const dialogo = document.getElementById('dialogo');
const formulario = document.getElementById('formulario');
const miga = document.getElementById('miga-vista');
const reducirMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fecha = v => (v ? String(v).slice(0, 10) : '');
const DINERO = ['costo', 'monto', 'costo_acumulado'];
const dinero = n => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const ICONOS = {
  envios: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/></svg>',
  ruta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M1 3h14v13H1z"/><path d="M15 8h4l4 4v4h-8z"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="19" r="2"/></svg>',
  entregado: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.2 2.4 2.4 4.6-4.9"/></svg>',
  dinero: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M17 6.5c0-1.9-2.2-3-5-3s-5 1.1-5 3 2 2.8 5 3.5 5 1.6 5 3.5-2.2 3-5 3-5-1.1-5-3"/></svg>'
};

async function api(url, opciones = {}) {
  const r = await fetch(API + url, { headers: { 'Content-Type': 'application/json' }, ...opciones });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(datos.error || 'Error ' + r.status);
  return datos;
}

let temporizador;
function aviso(texto, mal = false) {
  const el = document.getElementById('aviso');
  el.textContent = texto;
  el.className = mal ? 'mal' : '';
  el.hidden = false;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => (el.hidden = true), 4000);
}

function celda(clave, v) {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return `<span class="etiqueta ${v ? 'si' : 'no'}">${v ? 'Activo' : 'Inactivo'}</span>`;
  if (clave === 'estado') return `<span class="etiqueta ${esc(v)}">${esc(String(v).replace('_', ' '))}</span>`;
  if (Array.isArray(v)) return esc(v.join(', '));
  if (typeof v === 'object') return esc(Object.values(v).reverse().join(', ')); // destino
  if (typeof v === 'number') return DINERO.includes(clave) ? dinero(v) : String(v);
  if (/^\d{4}-\d{2}-\d{2}T/.test(v)) return fecha(v);
  return esc(v);
}

function tabla(cols, filas, conAcciones = false) {
  if (!filas.length) return '<div class="tabla-caja"><p class="vacio">No hay resultados con estos filtros.</p></div>';
  const cabeza = cols.map(([, l]) => `<th>${esc(l)}</th>`).join('') + (conAcciones ? '<th></th>' : '');
  const cuerpo = filas.map(f => {
    const tds = cols.map(([k]) => {
      const v = f[k];
      return `<td class="${typeof v === 'number' ? 'num' : ''}">${celda(k, v)}</td>`;
    }).join('');
    const acc = conAcciones
      ? `<td class="acc"><button class="mini" data-act="editar" data-id="${esc(f._id)}">Editar</button><button class="mini borrar" data-act="borrar" data-id="${esc(f._id)}">Eliminar</button></td>`
      : '';
    return `<tr>${tds}${acc}</tr>`;
  }).join('');
  return `<div class="tabla-caja"><div class="tabla-scroll"><table><thead><tr>${cabeza}</tr></thead><tbody>${cuerpo}</tbody></table></div></div>`;
}

const esqueletoTabla = () => `<div class="tabla-caja"><div class="esqueleto">${'<span class="esqueleto-linea"></span>'.repeat(6)}</div></div>`;

function opcionesHtml(lista, seleccionado) {
  return lista.map(o => {
    const [v, l] = Array.isArray(o) ? o : [o, o === '' ? 'Todos' : o];
    return `<option value="${esc(v)}" ${String(v) === String(seleccionado) ? 'selected' : ''}>${esc(l)}</option>`;
  }).join('');
}

function campoHtml(c, valor = '') {
  let control;
  if (c.t === 'select') {
    control = `<select name="${c.n}" id="f-${c.n}" ${c.req ? 'required' : ''}>${opcionesHtml(c.o || [], valor)}</select>`;
  } else {
    control = `<input name="${c.n}" id="f-${c.n}" type="${c.t}" value="${esc(valor)}" ${c.req ? 'required' : ''} ${c.min !== undefined ? `min="${c.min}"` : ''} ${c.step ? `step="${c.step}"` : ''}>`;
  }
  return `<label for="f-${c.n}">${esc(c.l)}${c.req ? ' *' : ''}${control}</label>`;
}

function encabezado({ eyebrow, titulo, desc, accion = '' }) {
  return `<header class="cabecera aparecer">
    <div class="cabecera-texto">
      <span class="eyebrow">${eyebrow}</span>
      <h2>${titulo}</h2>
      ${desc ? `<p class="sub">${desc}</p>` : ''}
    </div>
    ${accion ? `<div class="cabecera-acciones">${accion}</div>` : ''}
  </header>`;
}

const ENTIDADES = {
  clientes: {
    titulo: 'Clientes', singular: 'cliente', ruta: '/clientes',
    eyebrow: 'Directorio', desc: 'Administra las personas y empresas que envían con RapidExpress.',
    campos: [
      { n: 'nombre', l: 'Nombre', t: 'text', req: true },
      { n: 'telefono', l: 'Teléfono', t: 'text' },
      { n: 'correo', l: 'Correo', t: 'email', req: true },
      { n: 'departamento', l: 'Departamento', t: 'select', o: DEPTOS }
    ],
    cols: [['_id', 'ID'], ['nombre', 'Nombre'], ['telefono', 'Teléfono'], ['correo', 'Correo'], ['departamento', 'Departamento']]
  },
  repartidores: {
    titulo: 'Repartidores', singular: 'repartidor', ruta: '/repartidores',
    eyebrow: 'Flota', desc: 'Controla el equipo que mueve cada paquete por el país.',
    campos: [
      { n: 'nombre', l: 'Nombre', t: 'text', req: true },
      { n: 'telefono', l: 'Teléfono', t: 'text' },
      { n: 'activo', l: 'Estado', t: 'select', o: [['true', 'Activo'], ['false', 'Inactivo']] }
    ],
    cols: [['_id', 'ID'], ['nombre', 'Nombre'], ['telefono', 'Teléfono'], ['activo', 'Estado']],
    aForm: f => ({ ...f, activo: String(f.activo) })
  },
  envios: {
    titulo: 'Envíos', singular: 'envío', ruta: '/envios',
    eyebrow: 'Operación', desc: 'Sigue el ciclo completo de cada paquete, desde el origen hasta la entrega.',
    campos: [
      { n: 'cliente_id', l: 'Cliente', t: 'select', req: true, fuente: '/clientes' },
      { n: 'repartidor_id', l: 'Repartidor', t: 'select', req: true, fuente: '/repartidores' },
      { n: 'ruta_id', l: 'Ruta', t: 'select', req: true, fuente: '/rutas' },
      { n: 'estado', l: 'Estado', t: 'select', o: ESTADOS_ENVIO },
      { n: 'costo', l: 'Costo (USD)', t: 'number', req: true, min: 0, step: '0.01' },
      { n: 'peso_kg', l: 'Peso (kg)', t: 'number', req: true, min: 0.1, step: '0.1' },
      { n: 'fecha_envio', l: 'Fecha de envío', t: 'date', req: true },
      { n: 'fecha_entrega', l: 'Fecha de entrega', t: 'date' },
      { n: 'departamento', l: 'Departamento destino', t: 'select', req: true, o: DEPTOS },
      { n: 'municipio', l: 'Municipio destino', t: 'text', req: true }
    ],
    cols: [['_id', 'ID'], ['codigo_rastreo', 'Rastreo'], ['cliente_id', 'Cliente'], ['repartidor_id', 'Repartidor'], ['ruta_id', 'Ruta'],
      ['estado', 'Estado'], ['costo', 'Costo'], ['peso_kg', 'Peso (kg)'], ['fecha_envio', 'Enviado'], ['fecha_entrega', 'Entregado'], ['destino', 'Destino']],
    aForm: f => ({
      ...f,
      fecha_envio: fecha(f.fecha_envio),
      fecha_entrega: fecha(f.fecha_entrega),
      departamento: f.destino?.departamento,
      municipio: f.destino?.municipio
    })
  }
};

let actual = null;
let filas = [];
let editandoId = null;

/* ---------- Resumen / dashboard ---------- */

function animarKpi(id, valor, { prefijo = '', decimales = 0 } = {}) {
  const el = document.getElementById(id);
  if (!el) return;
  const formato = n => prefijo + n.toLocaleString('en-US', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
  el.textContent = formato(valor);
  if (reducirMovimiento || !valor) return;
  let terminado = false;
  const fijarFinal = () => {
    if (terminado) return;
    terminado = true;
    el.textContent = formato(valor);
  };
  setTimeout(fijarFinal, 1300);
  const inicio = performance.now();
  const duracion = 950;
  const paso = ahora => {
    if (!document.body.contains(el)) return;
    const t = Math.min(1, Math.max(0, (ahora - inicio) / duracion));
    const suave = 1 - Math.pow(1 - t, 3);
    el.textContent = formato(valor * suave);
    if (t < 1) requestAnimationFrame(paso);
    else terminado = true;
  };
  requestAnimationFrame(paso);
}

function nota(id, texto) {
  const el = document.getElementById(id);
  if (el) el.textContent = texto;
}

function kpiHtml({ id, icono, color, etiqueta, notaInicial }) {
  return `<article class="kpi aparecer">
    <div class="kpi-cab">
      <span class="kpi-icono ${color}">${ICONOS[icono]}</span>
      <span class="kpi-etiqueta">${etiqueta}</span>
    </div>
    <strong class="kpi-valor" id="kpi-${id}">0</strong>
    <span class="kpi-nota" id="nota-${id}">${notaInicial}</span>
  </article>`;
}

async function mostrarResumen() {
  actual = null;
  document.title = 'Resumen · RapidExpress';
  miga.textContent = 'Resumen';

  contenido.innerHTML = encabezado({
    eyebrow: 'Centro de control',
    titulo: 'Cada envío, <span class="degradado">bajo control.</span>',
    desc: 'Una vista clara de tu operación: paquetes en movimiento, entregas completadas y el valor que generas.',
    accion: `<button class="primario" data-ir="envios" data-nuevo="true">Nuevo envío</button>`
  }) + `
    <div class="kpis">
      ${kpiHtml({ id: 'envios', icono: 'envios', color: '', etiqueta: 'Envíos totales', notaInicial: 'Cargando actividad…' })}
      ${kpiHtml({ id: 'enruta', icono: 'ruta', color: 'cian', etiqueta: 'En ruta', notaInicial: 'Cargando actividad…' })}
      ${kpiHtml({ id: 'entregados', icono: 'entregado', color: 'verde', etiqueta: 'Entregados', notaInicial: 'Cargando actividad…' })}
      ${kpiHtml({ id: 'ingresos', icono: 'dinero', color: 'morado', etiqueta: 'Valor en operación', notaInicial: 'Cargando actividad…' })}
    </div>

    <div class="rejilla-doble">
      <section class="panel aparecer">
        <div class="panel-cabecera">
          <div>
            <h3>Estado de los envíos</h3>
            <p>Distribución actual de tu operación</p>
          </div>
          <span class="chip">Tiempo real</span>
        </div>
        <div class="barras-estado" id="grafico-estados">
          <div class="esqueleto">
            <span class="esqueleto-linea"></span><span class="esqueleto-linea"></span>
            <span class="esqueleto-linea"></span><span class="esqueleto-linea"></span>
          </div>
        </div>
      </section>

      <section class="panel aparecer">
        <div class="panel-cabecera">
          <div>
            <h3>Clientes top</h3>
            <p>Mayor volumen de envíos</p>
          </div>
        </div>
        <div id="top-clientes"><p class="panel-vacio">Cargando clientes…</p></div>
      </section>
    </div>

    <section class="panel actividad aparecer">
      <div class="panel-cabecera">
        <div>
          <h3>Actividad reciente</h3>
          <p>Los últimos envíos registrados en el sistema</p>
        </div>
        <button class="mini" data-ir="envios">Ver todos</button>
      </div>
      <div id="recientes">${esqueletoTabla()}</div>
    </section>`;

  const [enviosR, clientesR, repartidoresR, topR] = await Promise.allSettled([
    api('/envios'),
    api('/clientes'),
    api('/repartidores'),
    api('/busquedas/clientes-top?min_envios=1')
  ]);

  if (actual !== null) return; // el usuario cambió de vista mientras cargaba

  const envios = enviosR.status === 'fulfilled' ? enviosR.value : [];
  const clientes = clientesR.status === 'fulfilled' ? clientesR.value : [];
  const repartidores = repartidoresR.status === 'fulfilled' ? repartidoresR.value : [];
  const top = topR.status === 'fulfilled' ? topR.value : [];
  const fallo = [enviosR, clientesR, repartidoresR].find(r => r.status === 'rejected');

  if (fallo) {
    const cabecera = contenido.querySelector('.cabecera');
    if (cabecera) cabecera.insertAdjacentHTML('afterend', `<div class="aviso-conexion">
      No se pudo leer la base de datos. El panel se muestra vacío. <strong>${esc(fallo.reason?.message || '')}</strong>
    </div>`);
  }

  const total = envios.length;
  const enRuta = envios.filter(e => e.estado === 'en_ruta').length;
  const entregados = envios.filter(e => e.estado === 'entregado').length;
  const valor = envios.reduce((s, e) => s + (Number(e.costo) || 0), 0);
  const activos = repartidores.filter(r => r.activo).length;

  animarKpi('kpi-envios', total);
  animarKpi('kpi-enruta', enRuta);
  animarKpi('kpi-entregados', entregados);
  animarKpi('kpi-ingresos', valor, { prefijo: '$', decimales: 2 });

  nota('nota-envios', `${clientes.length} cliente${clientes.length === 1 ? '' : 's'} registrado${clientes.length === 1 ? '' : 's'}`);
  nota('nota-enruta', total ? `${Math.round((enRuta / total) * 100)}% de la operación` : 'Sin envíos en curso');
  nota('nota-entregados', total ? `${Math.round((entregados / total) * 100)}% completado` : 'Aún sin entregas');
  nota('nota-ingresos', `${activos} repartidor${activos === 1 ? '' : 'es'} activo${activos === 1 ? '' : 's'}`);

  const conteo = Object.fromEntries(ESTADOS_ENVIO.map(e => [e, 0]));
  envios.forEach(e => { if (conteo[e.estado] !== undefined) conteo[e.estado]++; });
  const max = Math.max(1, ...Object.values(conteo));

  const grafico = document.getElementById('grafico-estados');
  if (grafico) {
    grafico.innerHTML = ESTADOS_ENVIO.map(e => `
      <div class="barra-estado">
        <div class="barra-info">
          <span>${NOMBRE_ESTADO[e]}</span>
          <strong>${conteo[e]}</strong>
        </div>
        <div class="barra-pista">
          <span class="barra-relleno ${e}" style="width:${(conteo[e] / max) * 100}%"></span>
        </div>
      </div>`).join('');
  }

  const topClientes = document.getElementById('top-clientes');
  if (topClientes) {
    const lista = top.slice(0, 5);
    if (!lista.length) {
      topClientes.innerHTML = '<p class="panel-vacio">Aún no hay envíos agrupados por cliente.</p>';
    } else {
      const maxEnvios = Math.max(1, ...lista.map(c => c.total_envios));
      topClientes.innerHTML = `<ul class="lista-top">${lista.map((c, i) => `
        <li class="item-top">
          <span class="rango">${i + 1}</span>
          <div class="item-top-datos">
            <div class="item-top-linea">
              <strong>${esc(c.nombre)}</strong>
              <span>${c.total_envios} envío${c.total_envios === 1 ? '' : 's'}</span>
            </div>
            <span class="pista-top"><span style="width:${(c.total_envios / maxEnvios) * 100}%"></span></span>
          </div>
          <span class="monto">${dinero(c.costo_acumulado)}</span>
        </li>`).join('')}</ul>`;
    }
  }

  const recientes = document.getElementById('recientes');
  if (recientes) {
    if (enviosR.status !== 'fulfilled') {
      recientes.innerHTML = '<div class="tabla-caja"><p class="vacio">No se pudieron cargar los envíos. Verifica que el servidor y MongoDB estén activos.</p></div>';
    } else {
      const nombres = new Map(clientes.map(c => [c._id, c.nombre]));
      const ultimos = [...envios]
        .sort((a, b) => new Date(b.fecha_envio) - new Date(a.fecha_envio))
        .slice(0, 6)
        .map(e => ({ ...e, cliente: nombres.get(e.cliente_id) || e.cliente_id }));
      recientes.innerHTML = ultimos.length
        ? tabla([
            ['codigo_rastreo', 'Rastreo'], ['cliente', 'Cliente'], ['destino', 'Destino'],
            ['estado', 'Estado'], ['costo', 'Costo'], ['fecha_envio', 'Fecha']
          ], ultimos)
        : '<div class="tabla-caja"><p class="vacio">Todavía no hay envíos registrados. Crea el primero desde la sección Envíos.</p></div>';
    }
  }
}

/* ---------- CRUD ---------- */

async function mostrarCrud(nombre) {
  const cfg = ENTIDADES[nombre];
  actual = nombre;
  document.title = `${cfg.titulo} · RapidExpress`;
  miga.textContent = cfg.titulo;
  contenido.innerHTML = encabezado({
    eyebrow: cfg.eyebrow,
    titulo: cfg.titulo,
    desc: cfg.desc,
    accion: `<button class="primario" id="nuevo">Nuevo ${cfg.singular}</button>`
  }) + `<div id="tabla"></div>`;
  await cargarTabla();
}

async function cargarTabla() {
  const cfg = ENTIDADES[actual];
  const cont = document.getElementById('tabla');
  if (!cont) return;
  cont.innerHTML = esqueletoTabla();
  try {
    filas = await api(cfg.ruta);
    if (!document.body.contains(cont)) return;
    cont.innerHTML = filas.length
      ? tabla(cfg.cols, filas, true)
      : `<div class="tabla-caja"><p class="vacio">Aún no hay ${cfg.titulo.toLowerCase()}. Crea el primero con el botón de arriba.</p></div>`;
  } catch (e) {
    if (!document.body.contains(cont)) return;
    cont.innerHTML = `<p class="error">No se pudo cargar ${cfg.titulo.toLowerCase()}: ${esc(e.message)}</p>`;
  }
}

async function abrirFormulario(fila = null) {
  const cfg = ENTIDADES[actual];
  editandoId = fila ? fila._id : null;
  document.getElementById('dialogo-titulo').textContent = fila ? `Editar ${cfg.singular} ${fila._id}` : `Nuevo ${cfg.singular}`;
  document.getElementById('dialogo-error').hidden = true;

  const valores = fila ? (cfg.aForm ? cfg.aForm(fila) : fila) : {};
  const html = [];
  for (const c of cfg.campos) {
    let campo = c;
    if (c.fuente) { // carga las opciones desde la API (clientes, repartidores, rutas)
      const lista = await api(c.fuente);
      campo = { ...c, o: [['', 'Selecciona...'], ...lista.map(x => [x._id, `${x._id} - ${x.nombre}`])] };
    }
    html.push(campoHtml(campo, valores[c.n] ?? ''));
  }
  document.getElementById('dialogo-campos').innerHTML = html.join('');
  dialogo.showModal();
}

formulario.addEventListener('submit', async ev => {
  ev.preventDefault();
  const cfg = ENTIDADES[actual];
  const datos = Object.fromEntries(new FormData(formulario));
  const err = document.getElementById('dialogo-error');
  try {
    if (editandoId) await api(`${cfg.ruta}/${editandoId}`, { method: 'PUT', body: JSON.stringify(datos) });
    else await api(cfg.ruta, { method: 'POST', body: JSON.stringify(datos) });
    dialogo.close();
    aviso(editandoId ? 'Cambios guardados' : `${cfg.singular[0].toUpperCase() + cfg.singular.slice(1)} creado`);
    await cargarTabla();
  } catch (e) {
    err.textContent = e.message;
    err.hidden = false;
  }
});
document.getElementById('cancelar').addEventListener('click', () => dialogo.close());
document.getElementById('cerrar-dialogo').addEventListener('click', () => dialogo.close());

async function eliminar(id) {
  const cfg = ENTIDADES[actual];
  if (!confirm(`¿Eliminar ${cfg.singular} ${id}? Esta acción no se puede deshacer.`)) return;
  try {
    const r = await api(`${cfg.ruta}/${id}`, { method: 'DELETE' });
    aviso(r.mensaje);
    await cargarTabla();
  } catch (e) { aviso(e.message, true); }
}

/* ---------- Búsquedas con filtros ---------- */
const BUSQUEDAS = [
  {
    id: 'envios', titulo: 'Envíos pendientes o en ruta',
    desc: 'Filtra por estado, departamento de destino y rango de costo.',
    url: '/busquedas/envios',
    campos: [
      { n: 'estado', l: 'Estado', t: 'select', o: ['', 'pendiente', 'en_ruta'] },
      { n: 'departamento', l: 'Departamento', t: 'select', o: ['', ...DEPTOS] },
      { n: 'costo_min', l: 'Costo mínimo', t: 'number', min: 0, step: '0.01' },
      { n: 'costo_max', l: 'Costo máximo', t: 'number', min: 0, step: '0.01' }
    ],
    cols: [['codigo_rastreo', 'Rastreo'], ['estado', 'Estado'], ['cliente_id', 'Cliente'], ['repartidor_id', 'Repartidor'], ['destino', 'Destino'], ['costo', 'Costo'], ['fecha_envio', 'Enviado']]
  },
  {
    id: 'disponibles', titulo: 'Repartidores por disponibilidad y zona',
    desc: 'Muestra los repartidores con ruta asignada en la zona elegida.',
    url: '/busquedas/repartidores-disponibles',
    campos: [
      { n: 'disponible', l: 'Disponibilidad', t: 'select', o: [['true', 'Disponibles'], ['false', 'No disponibles']] },
      { n: 'zona', l: 'Zona', t: 'select', o: ['', ...DEPTOS] }
    ],
    cols: [['_id', 'ID'], ['nombre', 'Nombre'], ['telefono', 'Teléfono'], ['zonas', 'Zonas'], ['rutas', 'Rutas']]
  },
  {
    id: 'pagos', titulo: 'Pagos que requieren revisión',
    desc: 'Pagos pendientes o fallidos, filtrados por estado, método y monto.',
    url: '/busquedas/pagos-revision',
    campos: [
      { n: 'estado', l: 'Estado', t: 'select', o: ['', 'pendiente', 'fallido'] },
      { n: 'metodo', l: 'Método de pago', t: 'select', o: ['', 'tarjeta', 'efectivo', 'transferencia'] },
      { n: 'monto_min', l: 'Monto mínimo', t: 'number', min: 0, step: '0.01' },
      { n: 'monto_max', l: 'Monto máximo', t: 'number', min: 0, step: '0.01' }
    ],
    cols: [['_id', 'ID'], ['envio_id', 'Envío'], ['cliente_id', 'Cliente'], ['monto', 'Monto'], ['metodo', 'Método'], ['estado', 'Estado'], ['fecha', 'Fecha']]
  },
  {
    id: 'clientes', titulo: 'Clientes con más envíos y gasto acumulado',
    desc: 'Ordenados por cantidad de envíos y luego por costo acumulado.',
    url: '/busquedas/clientes-top',
    campos: [{ n: 'min_envios', l: 'Mínimo de envíos', t: 'number', min: 1, valor: '1' }],
    cols: [['cliente_id', 'ID'], ['nombre', 'Cliente'], ['total_envios', 'Envíos'], ['costo_acumulado', 'Costo acumulado']]
  },
  {
    id: 'top', titulo: 'Repartidores con alto volumen de entregas',
    desc: 'Cuenta solo los envíos en estado entregado.',
    url: '/busquedas/repartidores-top',
    campos: [{ n: 'min_entregados', l: 'Mínimo de entregas', t: 'number', min: 1, valor: '2' }],
    cols: [['repartidor_id', 'ID'], ['repartidor', 'Repartidor'], ['entregados', 'Entregas']]
  }
];

async function ejecutarBusqueda(b, form) {
  const salida = document.getElementById('res-' + b.id);
  if (!salida) return;
  const params = new URLSearchParams();
  for (const [k, v] of new FormData(form)) if (v !== '') params.append(k, v);
  try {
    const datos = await api(`${b.url}?${params}`);
    if (!document.body.contains(salida)) return;
    salida.innerHTML = tabla(b.cols, datos) + `<p class="resumen">${datos.length} resultado(s)</p>`;
  } catch (e) {
    if (!document.body.contains(salida)) return;
    salida.innerHTML = `<p class="error">${esc(e.message)}</p>`;
  }
}

function mostrarBusquedas() {
  actual = null;
  document.title = 'Búsquedas · RapidExpress';
  miga.textContent = 'Búsquedas';
  contenido.innerHTML = encabezado({
    eyebrow: 'Consultas inteligentes',
    titulo: 'Búsquedas',
    desc: 'Explora la operación con filtros por estado, zona, costo y volumen de entregas.'
  }) + BUSQUEDAS.map(b => `
    <section class="busqueda aparecer">
      <h3>${esc(b.titulo)}</h3>
      <p>${esc(b.desc)}</p>
      <form class="filtros" data-busqueda="${b.id}">
        ${b.campos.map(c => campoHtml({ ...c, n: c.n }, c.valor ?? '').replace(`id="f-${c.n}"`, `id="${b.id}-${c.n}"`).replace(`for="f-${c.n}"`, `for="${b.id}-${c.n}"`)).join('')}
        <button class="primario" type="submit">Buscar</button>
      </form>
      <div class="resultado" id="res-${b.id}"></div>
    </section>`).join('');
  document.querySelectorAll('form[data-busqueda]').forEach(form => {
    const b = BUSQUEDAS.find(x => x.id === form.dataset.busqueda);
    form.addEventListener('submit', ev => { ev.preventDefault(); ejecutarBusqueda(b, form); });
    ejecutarBusqueda(b, form); // muestra resultados iniciales
  });
}

/* ---------- Navegación y eventos ---------- */
function mostrar(vista) {
  document.querySelectorAll('#menu button').forEach(b => {
    const activo = b.dataset.vista === vista;
    b.classList.toggle('activo', activo);
    if (activo) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  if (vista === 'resumen') mostrarResumen();
  else if (vista === 'busquedas') mostrarBusquedas();
  else mostrarCrud(vista);
}

document.getElementById('menu').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-vista]');
  if (b) mostrar(b.dataset.vista);
});

document.querySelector('.marca').addEventListener('click', ev => {
  ev.preventDefault();
  mostrar('resumen');
});

contenido.addEventListener('click', ev => {
  const ir = ev.target.closest('[data-ir]');
  if (ir) {
    mostrar(ir.dataset.ir);
    if (ir.dataset.nuevo === 'true') abrirFormulario();
    return;
  }
  if (ev.target.id === 'nuevo') return abrirFormulario();
  const b = ev.target.closest('button[data-act]');
  if (!b) return;
  if (b.dataset.act === 'editar') abrirFormulario(filas.find(f => f._id === b.dataset.id));
  if (b.dataset.act === 'borrar') eliminar(b.dataset.id);
});

/* ---------- Fecha de la barra superior ---------- */
function actualizarFecha() {
  const el = document.getElementById('fecha-hoy');
  if (!el) return;
  const texto = new Intl.DateTimeFormat('es-SV', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date());
  el.textContent = texto.charAt(0).toUpperCase() + texto.slice(1);
}
actualizarFecha();
setInterval(actualizarFecha, 60000);

mostrar('resumen');
