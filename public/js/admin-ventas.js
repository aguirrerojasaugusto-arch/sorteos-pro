let paginaVentas = 1;
const itemsPorPagina = 5;
let ventasFiltradas = [];
let dniDebounceTimerAdmin = null;

function initVentas() {
  ventasFiltradas = globalData.tickets || [];
  paginaVentas = 1;
  renderizarTablaVentas();
  inyectarBotonesImpresion();
  inyectarMenuImprimir();
  inicializarBusquedaDNIAdmin();
  inicializarValidacionesFormulario(); // ✅ NUEVA FUNCIÓN AGREGADA AQUÍ
}

/* ==========================================
   ✅ NUEVAS VALIDACIONES EN TIEMPO REAL
========================================== */
function inicializarValidacionesFormulario() {
  // 1. Validar Celular (Solo números, máximo 9)
  const telInput = document.getElementById('venta-telefono');
  if (telInput) {
    telInput.addEventListener('input', (e) => {
      e.target.value = e.target.value.replace(/\D/g, '').slice(0, 9);
    });
  }

  // 2. Validar Nombre (Solo letras y espacios, convertir a MAYÚSCULAS)
  const nombreInput = document.getElementById('venta-nombre');
  if (nombreInput) {
    nombreInput.addEventListener('input', (e) => {
      // Permite letras (con acentos y ñ) y espacios. Bloquea números y símbolos.
      e.target.value = e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s]/g, '').toUpperCase();
    });
  }
}

/* ==========================================
   AUTOCOMPLETADO POR DNI (VENTA PRESENCIAL)
========================================== */
function inicializarBusquedaDNIAdmin() {
  const dniInput = document.getElementById('venta-dni');
  if (!dniInput) return;

  dniInput.addEventListener('input', (e) => {
    // ✅ Valida DNI: Solo números, máximo 8
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 8);
    const dni = e.target.value;
    const statusBadge = document.getElementById('dni-status-admin');

    if (dni.length < 8) {
      if (statusBadge) {
        statusBadge.textContent = '';
        statusBadge.className = 'status-badge';
      }
      setCamposVentaEditables(true);
      return;
    }

    if (statusBadge) {
      statusBadge.textContent = 'Buscando...';
      statusBadge.className = 'status-badge buscando';
    }
    setCamposVentaEditables(false);

    clearTimeout(dniDebounceTimerAdmin);
    dniDebounceTimerAdmin = setTimeout(() => buscarClientePorDNIAdmin(dni), 500);
  });
}

async function buscarClientePorDNIAdmin(dni) {
  const statusBadge = document.getElementById('dni-status-admin');
  try {
    const res = await fetch(`/api/public/cliente/${dni}`);
    const data = await res.json();

    if (data.encontrado) {
      const nombreCompleto = `${data.datos.nombres || ''} ${data.datos.apellidos || ''}`.trim().toUpperCase();
      document.getElementById('venta-nombre').value = nombreCompleto;
      document.getElementById('venta-telefono').value = (data.datos.celular || '').toUpperCase();
      document.getElementById('venta-departamento').value = (data.datos.departamento || '').toUpperCase();
      if (statusBadge) {
        statusBadge.textContent = '✓ Registrado';
        statusBadge.className = 'status-badge encontrado';
      }
      setCamposVentaEditables(false);
    } else {
      if (statusBadge) {
        statusBadge.textContent = '✗ Nuevo (Se guardará)';
        statusBadge.className = 'status-badge nuevo';
      }
      setCamposVentaEditables(true);
    }
  } catch (error) {
    console.error('Error al buscar cliente:', error);
    if (statusBadge) {
      statusBadge.textContent = 'Error de red';
    }
    setCamposVentaEditables(true);
  }
}

function setCamposVentaEditables(esEditable) {
  const nombreInput = document.getElementById('venta-nombre');
  const telefonoInput = document.getElementById('venta-telefono');
  const deptoInput = document.getElementById('venta-departamento');
  if (nombreInput) nombreInput.readOnly = !esEditable;
  if (telefonoInput) telefonoInput.readOnly = !esEditable;
  if (deptoInput) deptoInput.readOnly = !esEditable;
}

/* ---------- IMPRESIÓN ---------- */
function mapearTicketsParaImpresion(tickets) {
  const sorteos = globalData.sorteos || [];
  const marca = (globalData.config && globalData.config.brand_name) || 'ARTESANIA MARIPOSITA';
  return (tickets || []).map(t => {
    const s = sorteos.find(x => x.id === t.sorteo_id);
    return {
      codigo: String(t.codigo_ticket || '').split('-').pop(),
      nombre: t.cliente_nombre || '-',
      dni: t.cliente_dni || '',
      celular: t.cliente_telefono || t.telefono || '',
      departamento: t.cliente_departamento || t.departamento || '',
      sorteo: s ? s.nombre : ('Sorteo #' + (t.sorteo_id ?? '?')),
      marca
    };
  });
}

function abrirHojaImpresionTodos() {
  const todos = mapearTicketsParaImpresion(globalData.tickets || []);
  if (!todos.length) return alert('No hay tickets vendidos registrados todavía.');
  sessionStorage.setItem('ticketsParaImprimir', JSON.stringify(todos));
  window.open('/imprimir-tickets.html?modo=todos', '_blank');
}

function imprimirEstaVenta() {
  const tickets = JSON.parse(sessionStorage.getItem('ticketsVenta') || '[]');
  if (!tickets.length) return alert('Primero emite un ticket para poder imprimir.');
  sessionStorage.setItem('ticketsParaImprimir', JSON.stringify(tickets));
  window.open('/imprimir-tickets.html?modo=venta', '_blank');
}

function inyectarBotonesImpresion() {
  // Intencionalmente vacío
}

function inyectarMenuImprimir() {
  return; // El botón ahora está fijo en el HTML debajo de Revisión Manual
}

/* ---------- TABLA / FILTRO ---------- */
function filtrarVentas() {
  const query = document.getElementById('search-ventas').value.toLowerCase().trim();
  if (!query) {
    ventasFiltradas = globalData.tickets || [];
  } else {
    ventasFiltradas = (globalData.tickets || []).filter(t => {
      const codigo = t.codigo_ticket ? t.codigo_ticket.toString().toLowerCase() : '';
      const dni = t.cliente_dni ? t.cliente_dni.toString() : '';
      const nombre = t.cliente_nombre ? t.cliente_nombre.toLowerCase() : '';
      const telefono = (t.telefono || t.cliente_telefono) ? (t.telefono || t.cliente_telefono).toString() : '';
      const depto = (t.departamento || t.cliente_departamento) ? (t.departamento || t.cliente_departamento).toLowerCase() : '';
      return codigo.includes(query) || dni.includes(query) || nombre.includes(query) || telefono.includes(query) || depto.includes(query);
    });
  }
  paginaVentas = 1;
  renderizarTablaVentas();
}

function cambiarPaginaVentas(direccion) {
  const totalPaginas = Math.ceil(ventasFiltradas.length / itemsPorPagina) || 1;
  const nuevaPagina = paginaVentas + direccion;
  if (nuevaPagina >= 1 && nuevaPagina <= totalPaginas) {
    paginaVentas = nuevaPagina;
    renderizarTablaVentas();
  }
}

function renderizarTablaVentas() {
  const tbody = document.getElementById('tbody-ventas');
  if (!tbody) return;

  const totalPaginas = Math.ceil(ventasFiltradas.length / itemsPorPagina) || 1;
  const inicio = (paginaVentas - 1) * itemsPorPagina;
  const fin = inicio + itemsPorPagina;
  const ticketsAMostrar = ventasFiltradas.slice(inicio, fin);

  let htmlVentas = ticketsAMostrar.length > 0 ? ticketsAMostrar.map(t => {
    const fecha = new Date(t.creado_en);
    const telefono = t.telefono || t.cliente_telefono || '-';
    const depto = t.departamento || t.cliente_departamento || '-';
    const cant = t.cantidad_sorteos || t.cantidad_tickets || 1;
    const monto = t.total_pagado || 0;
    const comprobanteUrl = t.comprobante_url || t.comprobante || '';
    const codigoMostrar = t.codigo_ticket ? t.codigo_ticket.toString().split('-').pop() : '---';

    let compHtml = '-';
    if (comprobanteUrl) {
      compHtml = `<a href="#" class="voucher-link" onmouseenter="showPreview(event, '${comprobanteUrl}')" onmouseleave="hidePreview()" onclick="event.preventDefault()">Ver Imagen</a>`;
    }

    return `<tr>
      <td class="ticket-code">#${codigoMostrar}</td>
      <td>${t.cliente_dni || '-'}</td>
      <td>${t.cliente_nombre || '-'}</td>
      <td>${telefono}</td>
      <td>${depto}</td>
      <td>${fecha.toLocaleDateString()} ${fecha.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</td>
      <td>${cant}</td>
      <td>S/ ${Number(monto).toFixed(2)}</td>
      <td>${compHtml}</td>
    </tr>`;
  }).join('') : `<tr><td colspan="9" class="empty-table-msg">No se encontraron ventas.</td></tr>`;

  tbody.innerHTML = htmlVentas;

  const infoPagina = document.getElementById('info-pagina-ventas');
  const btnPrev = document.getElementById('btn-prev-ventas');
  const btnNext = document.getElementById('btn-next-ventas');
  if (infoPagina) infoPagina.textContent = `Página ${paginaVentas} de ${totalPaginas}`;
  if (btnPrev) btnPrev.disabled = paginaVentas === 1;
  if (btnNext) btnNext.disabled = paginaVentas === totalPaginas;
}

function calcularTotal() {
  const sorteoId = Number(document.getElementById('venta-sorteo').value);
  const cant = Number(document.getElementById('venta-cantidad').value) || 1;
  const sorteo = globalData.sorteos?.find(s => s.id === sorteoId);
  const precio = sorteo ? sorteo.precio_jugada : 0;
  document.getElementById('venta-total').value = `S/ ${(precio * cant).toFixed(2)}`;
}

function generarNumerosUnicos(cantidad, maximo) {
  const numeros = new Set();
  while (numeros.size < cantidad) numeros.add(Math.floor(Math.random() * maximo) + 1);
  return Array.from(numeros).sort((a, b) => a - b);
}

function mostrarModalComprobante(datos) {
  document.getElementById('comp-nombre').textContent = datos.nombre;
  document.getElementById('comp-dni').textContent = datos.dni;
  document.getElementById('comp-celular').textContent = datos.celular || '-';
  document.getElementById('comp-departamento').textContent = datos.departamento || '-';
  document.getElementById('comp-sorteo').textContent = datos.sorteo;
  
  const fechaSorteoEl = document.getElementById('comp-fecha-sorteo');
  if (fechaSorteoEl) fechaSorteoEl.textContent = datos.fechaSorteo || 'Por definir';

  document.getElementById('comp-total').textContent = datos.total;

  const lista = document.getElementById('comp-lista-tickets');
  lista.innerHTML = '';
  datos.tickets.forEach(t => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="ticket-num">${t.codigo}</span>`;
    lista.appendChild(li);
  });

  document.getElementById('modal-comprobante-venta').classList.remove('hidden');
}

function cerrarModalComprobante() {
  document.getElementById('modal-comprobante-venta').classList.add('hidden');
}

function imprimirEstaVentaDesdeModal() {
  imprimirEstaVenta();
  cerrarModalComprobante();
}

async function emitirTicketPresencial(event) {
  if (event) event.preventDefault();

  const btn = event.currentTarget || event.target;
  const sorteo_id = Number(document.getElementById('venta-sorteo').value);
  const nombre = document.getElementById('venta-nombre').value.trim();
  const dni = document.getElementById('venta-dni').value.trim();
  const telefono = document.getElementById('venta-telefono').value.trim();
  const departamento = document.getElementById('venta-departamento').value.trim();
  const cantidad = Number(document.getElementById('venta-cantidad').value) || 1;

  if (!nombre || !dni) return alert('Completa Nombre y DNI');
  if (dni.length !== 8) return alert('El DNI debe tener exactamente 8 dígitos numéricos');
  // ✅ NUEVA VALIDACIÓN FINAL: Si se ingresó teléfono, debe tener 9 dígitos
  if (telefono && telefono.length !== 9) return alert('El celular debe tener exactamente 9 dígitos numéricos');

  const sorteo = globalData.sorteos?.find(s => s.id === sorteo_id);
  if (!sorteo) return alert('❌ Sorteo no válido o no encontrado.');

  btn.textContent = 'Emitiendo...';
  btn.disabled = true;

  let exitos = 0;
  let codigos = [];
  const ticketsVenta = [];

  try {
    for (let i = 0; i < cantidad; i++) {
      const numeros = generarNumerosUnicos(sorteo.min_bolillas || 6, sorteo.max_numero || 51);
      const body = {
        sorteo_id, cliente_nombre: nombre, cliente_dni: dni, telefono, departamento,
        jugadas: [{ zona: 'A', numeros }], cantidad_sorteos: 1, si_o_si: false,
        total_pagado: sorteo.precio_jugada
      };
      const res = await fetch('/api/public/tickets', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
      if (res.ok) {
        const data = await res.json();
        const t = data.tickets ? data.tickets[0] : data.ticket;
        codigos.push(t.codigo_ticket);
        exitos++;
        ticketsVenta.push({
          codigo: String(t.codigo_ticket || '').split('-').pop(),
          nombre: t.cliente_nombre || nombre,
          dni: t.cliente_dni || dni,
          celular: t.cliente_telefono || telefono,
          departamento: t.cliente_departamento || departamento,
          sorteo: sorteo.nombre,
          fechaSorteo: sorteo.fecha_sorteo ? new Date(sorteo.fecha_sorteo).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }) : 'Por definir'
        });
      } else {
        const errData = await res.json().catch(() => ({}));
        alert(`❌ Error al emitir el ticket ${i + 1}:\n${errData.error || 'Error desconocido del servidor'}`);
        break;
      }
    }

    if (exitos > 0) {
      sessionStorage.setItem('ticketsVenta', JSON.stringify(ticketsVenta));
      mostrarModalComprobante({
        nombre: nombre,
        dni: dni,
        celular: telefono,
        departamento: departamento,
        sorteo: sorteo.nombre,
        fechaSorteo: sorteo.fecha_sorteo ? new Date(sorteo.fecha_sorteo).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }) : 'Por definir',
        total: `S/ ${(sorteo.precio_jugada * exitos).toFixed(2)}`,
        tickets: ticketsVenta
      });
      
      document.getElementById('venta-nombre').value = '';
      document.getElementById('venta-dni').value = '';
      document.getElementById('venta-telefono').value = '';
      document.getElementById('venta-departamento').value = '';
      document.getElementById('venta-cantidad').value = '1';
      const statusBadge = document.getElementById('dni-status-admin');
      if (statusBadge) {
        statusBadge.textContent = '';
        statusBadge.className = 'status-badge';
      }
      setCamposVentaEditables(true);
      calcularTotal();

      if (typeof cargarDatosGlobales === 'function') {
        await cargarDatosGlobales();
        ventasFiltradas = globalData.tickets || [];
        paginaVentas = 1;
        renderizarTablaVentas();
      }
    } else if (cantidad > 0) {
      console.warn('No se emitió ningún ticket.');
    }
  } catch (err) {
    console.error('Error de conexión:', err);
    alert('Error de conexión con el servidor.');
  } finally {
    btn.textContent = '✅ Emitir Ticket y Mostrar Comprobante';
    btn.disabled = false;
  }
}

/* ============================================================
   ✅ LÓGICA DE REVISIÓN MANUAL (RESTAURADA)
   ============================================================ */
let revisionInterval = null;

async function cargarRevisionManual() {
  const tbody = document.getElementById('tbody-revision-manual');
  const emptyState = document.getElementById('revision-empty');
  if (!tbody) return;

  try {
    const res = await fetch('/api/admin/pagos/revision-manual');
    const data = await res.json();
    const pagos = data.pagos || [];

    const badge = document.getElementById('badge-revision');
    if (badge) {
      badge.textContent = pagos.length;
      badge.style.display = pagos.length > 0 ? 'inline-block' : 'none';
    }

    if (pagos.length === 0) {
      tbody.innerHTML = '';
      if (emptyState) emptyState.style.display = 'block';
      return;
    }
    if (emptyState) emptyState.style.display = 'none';

    tbody.innerHTML = pagos.map(p => {
      const fecha = new Date(p.creado_en).toLocaleString();
      return `
        <tr>
          <td style="font-size:11px;">${p.token.substring(0, 8)}...</td>
          <td>${p.cliente_dni}</td>
          <td>${p.cliente_nombre}</td>
          <td>${p.cliente_telefono || '-'}</td>
          <td>${p.sorteo_nombre || '-'}</td>
          <td style="font-weight:bold; color:#D31145;">S/ ${Number(p.monto_unico).toFixed(2)}</td>
          <td>${p.codigo_3_digitos || '-'}</td>
          <td>
            <button onclick="abrirModalCaptura('${p.token}', '${p.comprobante_url}', '${p.cliente_nombre}', '${p.cliente_dni}', '${p.monto_unico}')" style="padding:4px 8px; background:#007B4B; color:white; border:none; border-radius:4px; cursor:pointer;">Ver Foto</button>
          </td>
          <td>${fecha}</td>
          <td>
            <button onclick="abrirModalCaptura('${p.token}', '${p.comprobante_url}', '${p.cliente_nombre}', '${p.cliente_dni}', '${p.monto_unico}')" style="padding:4px 8px; background:#FDDD00; color:#333; border:none; border-radius:4px; cursor:pointer; font-weight:bold;">Revisar</button>
          </td>
        </tr>
      `;
    }).join('');
  } catch (e) {
    console.error('Error al cargar revisión manual:', e);
  }
}

window.abrirModalCaptura = function(token, url, nombre, dni, monto) {
  document.getElementById('captura-img').src = url || '';
  document.getElementById('captura-cliente').textContent = nombre;
  document.getElementById('captura-dni').textContent = dni;
  document.getElementById('captura-monto').textContent = `S/ ${Number(monto).toFixed(2)}`;
  
  const btnAprobar = document.getElementById('btn-aprobar-captura');
  const btnRechazar = document.getElementById('btn-rechazar-captura');
  
  btnAprobar.onclick = async () => {
    btnAprobar.disabled = true;
    btnAprobar.textContent = 'Aprobando...';
    try {
      const res = await fetch(`/api/admin/pagos/${token}/aprobar`, { method: 'POST' });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Error desconocido en el servidor');
      }
      
      document.getElementById('modal-captura').classList.add('hidden');
      alert('✅ Pago aprobado exitosamente.');
    } catch (error) {
      alert('❌ ATENCIÓN - ERROR AL APROBAR:\n\n' + error.message);
      document.getElementById('modal-captura').classList.add('hidden');
    } finally {
      await cargarRevisionManual(); 
      btnAprobar.disabled = false;
      btnAprobar.textContent = '✅ Aprobar Pago';
    }
  };

  btnRechazar.onclick = async () => {
    btnRechazar.disabled = true;
    btnRechazar.textContent = 'Rechazando...';
    try {
      const res = await fetch(`/api/admin/pagos/${token}/rechazar`, { 
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ motivo: 'Rechazado desde panel manual' })
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Error al rechazar');
      }
      document.getElementById('modal-captura').classList.add('hidden');
      alert('❌ Pago rechazado y números liberados.');
    } catch (error) {
      alert('❌ ATENCIÓN - ERROR AL RECHAZAR:\n\n' + error.message);
      document.getElementById('modal-captura').classList.add('hidden');
    } finally {
      await cargarRevisionManual();
      btnRechazar.disabled = false;
      btnRechazar.textContent = '❌ Rechazar Pago';
    }
  };

  btnAprobar.disabled = false;
  btnRechazar.disabled = false;
  btnAprobar.textContent = '✅ Aprobar Pago';
  btnRechazar.textContent = '❌ Rechazar Pago';

  document.getElementById('modal-captura').classList.remove('hidden');
};

function showPreview(e, url) {
  const preview = document.getElementById('hover-preview');
  const img = document.getElementById('hover-preview-img');
  if (!preview || !img) return;
  
  img.src = url;
  preview.style.display = 'block';
  
  const rect = e.target.getBoundingClientRect();
  
  let leftPos = rect.left - 320;
  if (leftPos < 10) leftPos = rect.right + 10;
  
  let topPos = rect.top - 100;
  if (topPos < 10) topPos = 10;

  preview.style.left = leftPos + 'px';
  preview.style.top = topPos + 'px';
}

function hidePreview() {
  const preview = document.getElementById('hover-preview');
  if (preview) preview.style.display = 'none';
}

// Enganchar la carga automática cuando el admin entra a la pestaña de ventas
const oldInitVentas = initVentas;
window.initVentas = function() {
  oldInitVentas();
  cargarRevisionManual();
  if (revisionInterval) clearInterval(revisionInterval);
  revisionInterval = setInterval(cargarRevisionManual, 15000);
};

// ✅ NUEVA FUNCIÓN: Controla los botones + y -
window.ajustarCantidadVenta = function(delta) {
  const input = document.getElementById('venta-cantidad');
  if (!input) return;
  
  let valorActual = parseInt(input.value) || 1;
  let nuevoValor = valorActual + delta;
  
  // Límites
  if (nuevoValor < 1) nuevoValor = 1;
  if (nuevoValor > 50) nuevoValor = 50;
  
  input.value = nuevoValor;
  
  // Llama a la función existente para actualizar el Total
  calcularTotal();
};