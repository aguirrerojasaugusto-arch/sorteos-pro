let adminKey = '';
let globalData = {};

// ✅ Variables para la paginación de clientes
let paginaClientes = 1;
const itemsPorPaginaClientes = 5;
let clientesFiltrados = [];

// --- AUTENTICACIÓN ---
function login() {
  const pass = document.getElementById('admin-pass').value;
  const btn = document.getElementById('btn-login');
  const errorMsg = document.getElementById('login-error');
  if (!pass) return alert('Ingresa la contraseña');
  btn.textContent = 'Verificando...'; btn.disabled = true; errorMsg.style.display = 'none';
  fetch('/api/admin/dashboard', { headers: { 'x-admin-key': pass } })
    .then(res => {
      if (res.ok) {
        adminKey = pass;
        document.getElementById('login-screen').style.display = 'none';
        document.getElementById('admin-panel').style.display = 'flex';
        cargarDatosGlobales();
      } else {
        errorMsg.style.display = 'block';
        document.getElementById('admin-pass').value = '';
      }
    })
    .catch(() => alert('Error de conexión'))
    .finally(() => { btn.textContent = 'Ingresar al Panel'; btn.disabled = false; });
}
document.getElementById('admin-pass').addEventListener('keypress', function (e) { if (e.key === 'Enter') login(); });

function logout() {
  adminKey = '';
  document.getElementById('admin-pass').value = '';
  document.getElementById('login-screen').style.display = 'flex';
  document.getElementById('admin-panel').style.display = 'none';
  cerrarSidebar();
}

// --- NAVEGACIÓN ---
function cambiarVista(viewId, element) {
  document.querySelectorAll('.section-view').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.menu-item').forEach(el => el.classList.remove('active'));
  document.getElementById('view-' + viewId).classList.add('active');
  element.classList.add('active');
  const titles = {
    config: 'Configuración',
    banners: 'Banners y Promos',
    usuarios: 'Usuarios',
    sorteos: 'Sorteos',
    ventas: 'Ventas',
    clientes: '👤 Clientes',
    'revision-manual': '📋 Revisión Manual'
  };
  document.getElementById('page-title').textContent = titles[viewId] || viewId;

  if (viewId === 'banners' && typeof initMedia === 'function') {
    setTimeout(() => initMedia(), 100);
  }
  if (viewId === 'revision-manual') {
    cargarRevisionManual();
  }
  if (viewId === 'clientes') {
    cargarClientes();
  }
  cerrarSidebar();
}

// ✅ Control del sidebar responsivo
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  if (sidebar.classList.contains('open')) {
    cerrarSidebar();
  } else {
    sidebar.classList.add('open');
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

function cerrarSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  if (sidebar) sidebar.classList.remove('open');
  if (overlay) overlay.classList.remove('active');
  document.body.style.overflow = '';
}

document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') cerrarSidebar();
});

window.addEventListener('resize', function() {
  if (window.innerWidth >= 1024) cerrarSidebar();
});

function actualizarSidebarMarca(brandName, logoUrl) {
  const brandEl = document.getElementById('sidebar-brand');
  const logoEl = document.getElementById('sidebar-logo');
  if (brandEl) brandEl.textContent = brandName || '🎰 Sorteos Pro';
  if (logoEl) {
    if (logoUrl) {
      logoEl.src = logoUrl;
      logoEl.style.display = 'block';
    } else {
      logoEl.src = '';
      logoEl.style.display = 'none';
    }
  }
}

// --- CARGA DE DATOS GLOBALES ---
async function cargarDatosGlobales() {
  const res = await fetch('/api/admin/dashboard', { headers: { 'x-admin-key': adminKey } });
  globalData = await res.json();
  console.log('🔧 Config cargada desde BD:', JSON.stringify(globalData.config, null, 2));

  actualizarSidebarMarca(globalData.config.brand_name, globalData.config.logo_marca);

  // Identidad
  document.getElementById('config-brand').value = globalData.config.brand_name || '';
  document.getElementById('config-footer').value = globalData.config.footer_legal || '';

  // Logo de la marca
  const logoUrl = globalData.config.logo_marca || '';
  const logoPreview = document.getElementById('preview-logo-marca');
  if (logoPreview) {
    if (logoUrl) {
      logoPreview.src = logoUrl;
      logoPreview.classList.add('d-block');
    } else {
      logoPreview.src = '';
      logoPreview.classList.remove('d-block');
    }
  }

  // Contacto y Redes
  document.getElementById('config-telefono').value = globalData.config.contacto_telefono || '';
  document.getElementById('config-direccion').value = globalData.config.contacto_direccion || '';
  document.getElementById('config-facebook').value = globalData.config.redes_facebook || '';
  document.getElementById('config-youtube').value = globalData.config.redes_youtube || '';
  document.getElementById('config-tiktok').value = globalData.config.redes_tiktok || '';

  // ✅ NUEVO: Cargar Yape
  const inputYapeNumero = document.getElementById('config-yape-numero');
  if (inputYapeNumero) inputYapeNumero.value = globalData.config.yape_numero || '';
  const inputYapeTitular = document.getElementById('config-yape-titular');
  if (inputYapeTitular) inputYapeTitular.value = globalData.config.yape_titular || '';

  if (globalData.bolas_logos) {
    globalData.bolas_logos.forEach(b => {
      const img = document.getElementById('preview-bola-' + b.posicion);
      if (img) { img.src = b.url_imagen; img.classList.add('d-block'); }
    });
  }

  let htmlUsuarios = globalData.usuarios?.length > 0
    ? globalData.usuarios.map(u => `<tr><td>${u.id}</td><td>${u.nombre}</td><td>${u.email}</td><td>${u.dni}</td><td>S/ ${u.saldo.toFixed(2)}</td></tr>`).join('')
    : `<tr><td colspan="5">No hay usuarios.</td></tr>`;
  document.getElementById('tbody-usuarios').innerHTML = htmlUsuarios;

  let htmlSorteos = ''; let optionsSorteos = '';
  globalData.sorteos.forEach(s => {
    // ✅ MODIFICADO: Formatear fecha y hora para Perú (GMT-5)
    const fechaLimite = s.fecha_sorteo 
      ? new Date(s.fecha_sorteo).toLocaleString('es-PE', { 
          timeZone: 'America/Lima', 
          day: '2-digit', 
          month: '2-digit', 
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false
        }) 
      : 'Sin fecha';

    htmlSorteos += `<tr>
      <td>${s.id}</td>
      <td>${s.nombre}</td>
      <td>${s.premio_descripcion || 'Sin premio'}</td>
      <td>S/ ${s.precio_jugada}</td>
      <td>${fechaLimite}</td>
      <td>${s.activo ? 'Activo' : 'Inactivo'}</td>
      <td>
        <button onclick="editarSorteo(${s.id})" class="btn-edit" style="background:#FDDD00; color:#333; border:none; padding:5px 10px; border-radius:4px; cursor:pointer; margin-right:5px;">Editar</button>
        <button onclick="eliminarSorteo(${s.id})" class="btn-delete" style="background:#DC3545; color:white; border:none; padding:5px 10px; border-radius:4px; cursor:pointer;">Eliminar</button>
      </td>
    </tr>`;
    optionsSorteos += `<option value="${s.id}">${s.nombre} (S/ ${s.precio_jugada})</option>`;
  });
  document.getElementById('tbody-sorteos').innerHTML = htmlSorteos;

  const selectSorteo = document.getElementById('venta-sorteo');
  if (selectSorteo) {
    selectSorteo.innerHTML = optionsSorteos;
    selectSorteo.onchange = calcularTotal;
    document.getElementById('venta-cantidad').oninput = calcularTotal;
    calcularTotal();
  }

  if (typeof initVentas === 'function') initVentas();
  if (typeof initMedia === 'function') initMedia();

  cargarContadorRevisionManual();
}

// ✅ NUEVO: Cargar contador de pagos en revisión manual
async function cargarContadorRevisionManual() {
  try {
    const res = await fetch('/api/admin/pagos/revision-manual/contador', {
      headers: { 'x-admin-key': adminKey }
    });
    if (!res.ok) return;
    const data = await res.json();
    const badge = document.getElementById('badge-revision');
    if (badge) {
      if (data.count > 0) {
        badge.textContent = data.count;
        badge.style.display = 'inline-block';
      } else {
        badge.style.display = 'none';
      }
    }
  } catch (e) {
    console.error('Error cargando contador revisión manual:', e);
  }
}

// ✅ NUEVO: Cargar lista de pagos en revisión manual
async function cargarRevisionManual() {
  const tbody = document.getElementById('tbody-revision-manual');
  const emptyState = document.getElementById('revision-empty');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="10">Cargando...</td></tr>';
  if (emptyState) emptyState.style.display = 'none';

  try {
    const res = await fetch('/api/admin/pagos/revision-manual', {
      headers: { 'x-admin-key': adminKey }
    });
    if (!res.ok) {
      tbody.innerHTML = '<tr><td colspan="10">Error al cargar datos</td></tr>';
      return;
    }
    const data = await res.json();
    const pagos = data.pagos || [];

    if (pagos.length === 0) {
      tbody.innerHTML = '';
      if (emptyState) emptyState.style.display = 'block';
      return;
    }

    tbody.innerHTML = pagos.map(p => {
      const fecha = p.creado_en ? new Date(p.creado_en).toLocaleString() : '-';
      const capturaHtml = p.captura_url
        ? `<button onclick="verCaptura('${p.token}', '${p.cliente_nombre}', '${p.cliente_dni}', ${p.monto_unico}, '${p.codigo_cliente_3d || ''}', '${p.captura_url}')" class="btn-edit">📸 Ver</button>`
        : '-';
      const codigo3d = p.codigo_cliente_3d || '-';
      const sorteoNombre = getSorteoNombre(p.sorteo_id);

      return `<tr>
        <td><code>${p.token.slice(0, 8)}...</code></td>
        <td>${p.cliente_dni || '-'}</td>
        <td>${p.cliente_nombre || '-'}</td>
        <td>${p.cliente_telefono || '-'}</td>
        <td>${sorteoNombre}</td>
        <td><strong>S/ ${Number(p.monto_unico).toFixed(2)}</strong></td>
        <td><code>${codigo3d}</code></td>
        <td>${capturaHtml}</td>
        <td>${fecha}</td>
        <td>
          <button onclick="aprobarPago('${p.token}')" class="btn-edit" style="background:#007B4B; color:white;">✅</button>
          <button onclick="rechazarPago('${p.token}')" class="btn-edit" style="background:#D31145; color:white;">❌</button>
        </td>
      </tr>`;
    }).join('');

    cargarContadorRevisionManual();
  } catch (e) {
    console.error('Error cargando revisión manual:', e);
    tbody.innerHTML = '<tr><td colspan="10">Error de conexión</td></tr>';
  }
}

function getSorteoNombre(sorteoId) {
  const sorteo = globalData.sorteos?.find(s => s.id === sorteoId);
  return sorteo ? sorteo.nombre : `Sorteo #${sorteoId}`;
}

// ✅ CORREGIDO: Manejo de la ventana modal y sus botones de acción
function verCaptura(token, cliente, dni, monto, codigo3d, capturaUrl) {
  document.getElementById('captura-img').src = capturaUrl;
  document.getElementById('captura-cliente').textContent = cliente || '-';
  document.getElementById('captura-dni').textContent = dni || '-';
  document.getElementById('captura-monto').textContent = `S/ ${Number(monto).toFixed(2)}`;
  document.getElementById('captura-codigo').textContent = codigo3d || '-';

  const btnAprobar = document.getElementById('btn-aprobar-captura');
  const btnRechazar = document.getElementById('btn-rechazar-captura');

  const newBtnAprobar = btnAprobar.cloneNode(true);
  const newBtnRechazar = btnRechazar.cloneNode(true);
  btnAprobar.parentNode.replaceChild(newBtnAprobar, btnAprobar);
  btnRechazar.parentNode.replaceChild(newBtnRechazar, btnRechazar);

  newBtnAprobar.onclick = async () => {
    const originalText = newBtnAprobar.innerHTML;
    newBtnAprobar.innerHTML = 'Aprobando...';
    newBtnAprobar.disabled = true;
    newBtnRechazar.disabled = true;

    const exito = await aprobarPago(token);

    newBtnAprobar.innerHTML = originalText;
    newBtnAprobar.disabled = false;
    newBtnRechazar.disabled = false;

    if (exito) cerrarModalCaptura();
  };

  newBtnRechazar.onclick = async () => {
    const exito = await rechazarPago(token);
    if (exito) cerrarModalCaptura();
  };

  document.getElementById('modal-captura').classList.remove('hidden');
}

function cerrarModalCaptura() {
  document.getElementById('modal-captura').classList.add('hidden');
}

// ✅ CORREGIDO: Aprobación con actualización optimista del DOM
async function aprobarPago(token) {
  if (!confirm('¿Confirmar aprobación de este pago? Se generarán los tickets.')) return false;

  try {
    const res = await fetch(`/api/admin/pagos/${token}/aprobar`, {
      method: 'POST',
      headers: {
        'x-admin-key': adminKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ operador: 'admin' })
    });

    if (res.ok) {
      alert('✅ Pago aprobado exitosamente. Tickets generados.');
      
      const filas = document.querySelectorAll('#tbody-revision-manual tr');
      filas.forEach(fila => {
        if (fila.innerHTML.includes(token)) fila.remove();
      });

      cargarRevisionManual();
      await cargarDatosGlobales();
      return true;
    } else {
      const err = await res.json().catch(() => ({}));
      alert('❌ Error: ' + (err.error || 'No se pudo aprobar'));
      return false;
    }
  } catch (e) {
    console.error('Error aprobando pago:', e);
    alert('Error de conexión');
    return false;
  }
}

// ✅ CORREGIDO: Rechazo con actualización optimista del DOM
async function rechazarPago(token) {
  const motivo = prompt('Motivo del rechazo (opcional):');
  if (motivo === null) return false;

  try {
    const res = await fetch(`/api/admin/pagos/${token}/rechazar`, {
      method: 'POST',
      headers: {
        'x-admin-key': adminKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ operador: 'admin', motivo: motivo || 'Rechazado por operador' })
    });

    if (res.ok) {
      alert('❌ Pago rechazado. Números liberados.');
      
      const filas = document.querySelectorAll('#tbody-revision-manual tr');
      filas.forEach(fila => {
        if (fila.innerHTML.includes(token)) fila.remove();
      });

      cargarRevisionManual();
      return true;
    } else {
      const err = await res.json().catch(() => ({}));
      alert('❌ Error: ' + (err.error || 'No se pudo rechazar'));
      return false;
    }
  } catch (e) {
    console.error('Error rechazando pago:', e);
    alert('Error de conexión');
    return false;
  }
}

// ✅ NUEVO: Agregar promo dinámicamente
function agregarPromo() {
  const container = document.getElementById('promos-container');
  if (!container) return;

  const index = container.children.length;
  const slot = document.createElement('div');
  slot.className = 'upload-slot';
  slot.dataset.promoIndex = index;
  slot.innerHTML = `
    <div class="file-input-wrapper">
      <label>Promo ${index + 1}</label>
      <img class="preview-img-dinamica" data-preview="promo-${index}" />
      <input type="file" accept="image/*" onchange="subirImagenPromo(${index}, this)" />
      <input type="text" class="input-fecha-promo" placeholder="Fecha (ej: 2026-12-31)" data-fecha="promo-${index}" />
      <button class="btn-eliminar-promo" onclick="eliminarPromo(this)">🗑️ Eliminar</button>
    </div>
  `;
  container.appendChild(slot);
}

// ✅ NUEVO: Eliminar promo
function eliminarPromo(btn) {
  if (!confirm('¿Eliminar esta promo?')) return;
  const slot = btn.closest('.upload-slot');
  if (slot) slot.remove();
}

// ✅ NUEVO: Subir imagen de promo
async function subirImagenPromo(index, fileInput) {
  const file = fileInput.files[0];
  if (!file) return;

  const formData = new FormData();
  formData.append('imagen', file);

  try {
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'x-admin-key': adminKey },
      body: formData
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return alert('❌ Error al subir imagen:\n' + (err.error || 'HTTP ' + res.status));
    }
    const data = await res.json();
    const preview = document.querySelector(`[data-preview="promo-${index}"]`);
    if (preview) {
      preview.src = data.url;
      preview.classList.add('d-block');
      preview.dataset.url = data.url;
    }
  } catch (e) {
    alert('Error de conexión al subir imagen');
  }
}

// ✅ NUEVO: Guardar promos (recoge todas las promos del contenedor)
async function guardarPromos() {
  const container = document.getElementById('promos-container');
  if (!container) return;

  const slots = container.querySelectorAll('.upload-slot');
  const promos = [];

  slots.forEach((slot, index) => {
    const preview = slot.querySelector(`[data-preview="promo-${index}"]`);
    const fechaInput = slot.querySelector(`[data-fecha="promo-${index}"]`);
    const url = preview?.dataset.url || preview?.src || '';
    const fecha = fechaInput?.value || '';

    if (url) {
      promos.push({ url_imagen: url, fecha });
    }
  });

  if (promos.length === 0) {
    return alert('⚠️ No hay promos con imagen para guardar.');
  }

  try {
    const res = await fetch('/api/admin/promos-laterales', {
      method: 'POST',
      headers: { 'x-admin-key': adminKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ promos })
    });
    if (res.ok) {
      alert(`✅ ${promos.length} promo(s) guardada(s) correctamente.`);
    } else {
      const err = await res.json().catch(() => ({}));
      alert('❌ Error:\n' + (err.error || 'HTTP ' + res.status));
    }
  } catch (e) {
    alert('Error de conexión');
  }
}

// ✅ NUEVO: GESTIÓN DE CLIENTES (CON PAGINACIÓN Y BUSCADOR)
async function cargarClientes() {
  const tbody = document.getElementById('tbody-clientes');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Cargando clientes...</td></tr>';

  try {
    const res = await fetch('/api/admin/clientes', { headers: { 'x-admin-key': adminKey } });
    if (!res.ok) throw new Error('Error al cargar clientes');
    
    const clientes = await res.json();
    
    window.clientesList = clientes;
    clientesFiltrados = clientes.slice();
    paginaClientes = 1;
    
    renderizarTablaClientes();

  } catch (e) {
    console.error(e);
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; color:red;">Error de conexión al cargar clientes.</td></tr>';
  }
}

// ✅ NUEVA FUNCIÓN: Renderizar tabla con paginación
function renderizarTablaClientes() {
  const tbody = document.getElementById('tbody-clientes');
  if (!tbody) return;

  const totalPaginas = Math.ceil(clientesFiltrados.length / itemsPorPaginaClientes) || 1;
  const inicio = (paginaClientes - 1) * itemsPorPaginaClientes;
  const fin = inicio + itemsPorPaginaClientes;
  const clientesAMostrar = clientesFiltrados.slice(inicio, fin);

  if (clientesFiltrados.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">No se encontraron clientes.</td></tr>';
  } else {
    tbody.innerHTML = clientesAMostrar.map(c => `
      <tr>
        <td>${c.dni}</td>
        <td>${c.nombre || '-'}</td>
        <td>${c.telefono || '-'}</td>
        <td>${c.departamento || '-'}</td>
        <td>
          <button onclick="editarCliente('${c.dni}')" class="btn-edit" style="background:#FDDD00; color:#333; border:none; padding:5px 10px; border-radius:4px; cursor:pointer; margin-right:5px;">Editar</button>
          <button onclick="eliminarCliente('${c.dni}')" class="btn-delete" style="background:#DC3545; color:white; border:none; padding:5px 10px; border-radius:4px; cursor:pointer;">Eliminar</button>
        </td>
      </tr>
    `).join('');
  }

  const infoPagina = document.getElementById('info-pagina-clientes');
  const btnPrev = document.getElementById('btn-prev-clientes');
  const btnNext = document.getElementById('btn-next-clientes');
  
  if (infoPagina) infoPagina.textContent = `Página ${paginaClientes} de ${totalPaginas}`;
  if (btnPrev) btnPrev.disabled = paginaClientes === 1;
  if (btnNext) btnNext.disabled = paginaClientes === totalPaginas;
}

// ✅ NUEVA FUNCIÓN: Buscador inteligente de clientes
window.filtrarClientes = function() {
  const query = document.getElementById('search-clientes').value.toLowerCase().trim();
  
  if (!query) {
    clientesFiltrados = window.clientesList.slice();
  } else {
    clientesFiltrados = window.clientesList.filter(c => {
      const dni = c.dni ? c.dni.toString() : '';
      const nombre = c.nombre ? c.nombre.toLowerCase() : '';
      const telefono = c.telefono ? c.telefono.toString() : '';
      const depto = c.departamento ? c.departamento.toLowerCase() : '';
      
      return dni.includes(query) || nombre.includes(query) || telefono.includes(query) || depto.includes(query);
    });
  }
  
  paginaClientes = 1;
  renderizarTablaClientes();
};

// ✅ NUEVA FUNCIÓN: Cambiar de página
window.cambiarPaginaClientes = function(direccion) {
  const totalPaginas = Math.ceil(clientesFiltrados.length / itemsPorPaginaClientes) || 1;
  const nuevaPagina = paginaClientes + direccion;
  if (nuevaPagina >= 1 && nuevaPagina <= totalPaginas) {
    paginaClientes = nuevaPagina;
    renderizarTablaClientes();
  }
};

// ✅ NUEVA FUNCIÓN: Abrir modal de edición con datos cargados
window.editarCliente = function(dni) {
  const cliente = window.clientesList?.find(c => c.dni === dni);
  if (!cliente) return alert('Cliente no encontrado');

  document.getElementById('edit-dni').value = cliente.dni;
  document.getElementById('edit-dni-visual').value = cliente.dni;
  document.getElementById('edit-nombre').value = cliente.nombre || '';
  document.getElementById('edit-telefono').value = cliente.telefono || '';
  document.getElementById('edit-departamento').value = cliente.departamento || '';

  // ✅ AGREGADO: Validaciones al abrir el modal
  const telInput = document.getElementById('edit-telefono');
  const nombreInput = document.getElementById('edit-nombre');
  
  // Remover listeners anteriores para evitar duplicados
  telInput.replaceWith(telInput.cloneNode(true));
  nombreInput.replaceWith(nombreInput.cloneNode(true));

  const newTelInput = document.getElementById('edit-telefono');
  const newNombreInput = document.getElementById('edit-nombre');

  newTelInput.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 9);
  });

  newNombreInput.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s]/g, '').toUpperCase();
  });

  document.getElementById('modal-editar-cliente').classList.remove('hidden');
};

window.cerrarModalEditarCliente = function() {
  document.getElementById('modal-editar-cliente').classList.add('hidden');
};

// ✅ NUEVA FUNCIÓN: Guardar cambios desde el modal
window.guardarEdicionCliente = async function(event) {
  event.preventDefault();
  const dni = document.getElementById('edit-dni').value;
  const nombre = document.getElementById('edit-nombre').value.trim();
  const telefono = document.getElementById('edit-telefono').value.trim();
  const departamento = document.getElementById('edit-departamento').value.trim();

  // ✅ VALIDACIÓN FINAL ANTES DE GUARDAR
  if (telefono && telefono.length !== 9) {
    return alert('El celular debe tener exactamente 9 dígitos numéricos.');
  }
  if (!nombre) {
    return alert('El nombre no puede estar vacío.');
  }

  const btn = event.target.querySelector('.btn-save');
  
  const body = {
    nombre: nombre,
    telefono: telefono,
    departamento: departamento
  };

  btn.disabled = true;
  btn.textContent = 'Guardando...';

  try {
    const res = await fetch(`/api/admin/clientes/${dni}`, {
      method: 'PUT',
      headers: { 'x-admin-key': adminKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    
    if (res.ok) {
      alert('✅ Cliente y tickets actualizados correctamente');
      cerrarModalEditarCliente();
      
      // ✅ MODIFICADO AQUÍ: 
      // Recargamos los datos globales (esto actualiza la tabla de "Últimas Ventas" de inmediato)
      await cargarDatosGlobales(); 
      
      // Recargamos la tabla de clientes para ver el cambio reflejado en la lista
      cargarClientes(); 
    } else {
      const err = await res.json();
      alert('❌ Error al actualizar: ' + (err.error || 'Desconocido'));
    }
  } catch (e) {
    alert('Error de conexión al actualizar cliente.');
  } finally {
    btn.disabled = false;
    btn.textContent = '💾 Guardar Cambios';
  }
};

window.eliminarCliente = async function(dni) {
  if (!confirm('¿Estás seguro de que deseas eliminar a este cliente? Esta acción no se puede deshacer.')) return;

  try {
    const res = await fetch(`/api/admin/clientes/${dni}`, {
      method: 'DELETE',
      headers: { 'x-admin-key': adminKey }
    });

    if (res.ok) {
      alert('✅ Cliente eliminado correctamente');
      cargarClientes();
    } else {
      const err = await res.json();
      alert('❌ Error al eliminar: ' + (err.error || 'Desconocido'));
    }
  } catch (e) {
    alert('Error de conexión al eliminar cliente.');
  }
};

// --- UI HELPERS ---
function showPreview(e, url) {
  const preview = document.getElementById('hover-preview');
  const img = document.getElementById('hover-preview-img');
  if (!preview || !img) return;
  img.src = url;
  preview.style.display = 'block';
  const rect = e.target.getBoundingClientRect();
  preview.style.left = (rect.left - 100) + 'px';
  preview.style.top = (rect.top - 260) + 'px';
}

function hidePreview() {
  const preview = document.getElementById('hover-preview');
  if (preview) preview.style.display = 'none';
}

// --- FUNCIONES DE SORTEOS (modal) ---
function abrirModalSorteo(id) {
  const modal = document.getElementById('modal-sorteo');
  const titulo = document.getElementById('modal-sorteo-titulo');
  const form = document.getElementById('form-sorteo');
  if (id) {
    const sorteo = globalData.sorteos.find(s => s.id === id);
    if (!sorteo) return;
    titulo.textContent = 'Editar Sorteo';
    document.getElementById('sorteo-id').value = sorteo.id;
    document.getElementById('sorteo-nombre').value = sorteo.nombre || '';
    document.getElementById('sorteo-subtitulo').value = sorteo.subtitulo || '';
    document.getElementById('sorteo-premio').value = sorteo.premio_descripcion || '';
    document.getElementById('sorteo-precio').value = sorteo.precio_jugada || '';
    document.getElementById('sorteo-fecha').value = sorteo.fecha_sorteo ? sorteo.fecha_sorteo.split('T')[0] : '';
    document.getElementById('sorteo-hora').value = sorteo.hora_sorteo || '';
    document.getElementById('sorteo-activo').value = sorteo.activo !== undefined ? String(sorteo.activo) : '1';
    if (sorteo.imagen) {
      document.getElementById('sorteo-imagen-url').value = sorteo.imagen;
      const prev = document.getElementById('preview-sorteo');
      if (prev) { prev.src = sorteo.imagen; prev.classList.add('d-block'); }
    }
    if (sorteo.banner_lateral) {
      document.getElementById('sorteo-banner-url').value = sorteo.banner_lateral;
      const prev = document.getElementById('preview-banner');
      if (prev) { prev.src = sorteo.banner_lateral; prev.classList.add('d-block'); }
    }
  } else {
    titulo.textContent = 'Crear Sorteo';
    form.reset();
    document.getElementById('sorteo-id').value = '';
    document.getElementById('sorteo-imagen-url').value = '';
    document.getElementById('sorteo-banner-url').value = '';
    const prev1 = document.getElementById('preview-sorteo');
    const prev2 = document.getElementById('preview-banner');
    if (prev1) { prev1.src = ''; prev1.classList.remove('d-block'); }
    if (prev2) { prev2.src = ''; prev2.classList.remove('d-block'); }
  }
  modal.classList.remove('hidden');
}

function cerrarModalSorteo() {
  document.getElementById('modal-sorteo').classList.add('hidden');
}

function editarSorteo(id) {
  abrirModalSorteo(id);
}

// ✅ NUEVO: Función para eliminar un sorteo
async function eliminarSorteo(id) {
  if (!confirm('¿Estás seguro que deseas eliminar este sorteo? Esta acción no se puede deshacer.')) {
    return;
  }

  try {
    const res = await fetch(`/api/admin/sorteos/${id}`, {
      method: 'DELETE',
      headers: { 'x-admin-key': adminKey }
    });

    const data = await res.json();

    if (res.ok) {
      alert('✅ ' + (data.message || 'Sorteo eliminado correctamente'));
      await cargarDatosGlobales();
    } else {
      alert('⚠️ ' + (data.error || 'Error al eliminar el sorteo'));
    }
  } catch (err) {
    console.error('Error al eliminar:', err);
    alert('❌ Error de conexión con el servidor.');
  }
}

async function subirImagenSorteo(tipo) {
  const fileInput = document.getElementById(tipo === 'imagen' ? 'sorteo-imagen' : 'sorteo-banner');
  const urlInput = document.getElementById(tipo === 'imagen' ? 'sorteo-imagen-url' : 'sorteo-banner-url');
  const previewId = tipo === 'imagen' ? 'preview-sorteo' : 'preview-banner';
  const file = fileInput.files[0];
  if (!file) return;
  const formData = new FormData();
  formData.append('imagen', file);
  try {
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'x-admin-key': adminKey },
      body: formData
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return alert('❌ Error al subir imagen:\n' + (err.error || 'HTTP ' + res.status));
    }
    const data = await res.json();
    urlInput.value = data.url;
    const preview = document.getElementById(previewId);
    if (preview) {
      preview.src = data.url;
      preview.classList.add('d-block');
    }
  } catch (e) {
    alert('Error de conexión al subir imagen');
  }
}

async function guardarSorteo(e) {
  e.preventDefault();
  const body = {
    id: document.getElementById('sorteo-id').value || undefined,
    nombre: document.getElementById('sorteo-nombre').value,
    slug: document.getElementById('sorteo-nombre').value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
    subtitulo: document.getElementById('sorteo-subtitulo').value,
    premio_descripcion: document.getElementById('sorteo-premio').value,
    precio_jugada: Number(document.getElementById('sorteo-precio').value),
    fecha_sorteo: document.getElementById('sorteo-fecha').value,
    hora_sorteo: document.getElementById('sorteo-hora').value,
    imagen: document.getElementById('sorteo-imagen-url').value || null,
    banner_lateral: document.getElementById('sorteo-banner-url').value || null,
    activo: Number(document.getElementById('sorteo-activo').value)
  };
  try {
    const res = await fetch('/api/admin/sorteos', {
      method: 'POST',
      headers: { 'x-admin-key': adminKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (res.ok) {
      alert('✅ Sorteo guardado correctamente');
      cerrarModalSorteo();
      await cargarDatosGlobales();
    } else {
      const err = await res.json().catch(() => ({}));
      alert('❌ Error al guardar sorteo:\n' + (err.error || 'HTTP ' + res.status));
    }
  } catch (e) {
    alert('Error de conexión al guardar sorteo');
  }
}

// --- FUNCIONES DE VENTAS ---
function calcularTotal() {
  const sorteoId = Number(document.getElementById('venta-sorteo').value);
  const cant = Number(document.getElementById('venta-cantidad').value) || 1;
  const sorteo = globalData.sorteos?.find(s => s.id === sorteoId);
  const precio = sorteo ? sorteo.precio_jugada : 0;
  const totalEl = document.getElementById('venta-total');
  if (totalEl) totalEl.value = `S/ ${(precio * cant).toFixed(2)}`;
}

// --- LOGO MARCA ---
async function subirLogoMarca() {
  const fileInput = document.getElementById('file-logo-marca');
  const file = fileInput.files[0];
  if (!file) return;
  const formData = new FormData();
  formData.append('imagen', file);
  try {
    const resUpload = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'x-admin-key': adminKey },
      body: formData
    });
    if (!resUpload.ok) {
      const err = await resUpload.json().catch(() => ({}));
      return alert('❌ Error al subir logo:\n' + (err.error || 'HTTP ' + resUpload.status));
    }
    const data = await resUpload.json();
    const url = data.url;
    console.log('📤 Logo subido, URL:', url);
    const preview = document.getElementById('preview-logo-marca');
    if (preview) {
      preview.src = url;
      preview.classList.add('d-block');
    }
    const resSave = await fetch('/api/admin/config', {
      method: 'POST',
      headers: { 'x-admin-key': adminKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ logo_marca: url })
    });
    if (resSave.ok) {
      alert('✅ Logo de la marca guardado correctamente');
      console.log('✅ logo_marca persistido en BD');
      actualizarSidebarMarca(globalData.config?.brand_name, url);
    } else {
      const err = await resSave.json().catch(() => ({}));
      alert('❌ Error al guardar logo en BD:\n' + (err.error || 'HTTP ' + resSave.status));
      console.error('❌ Error save logo:', err);
    }
  } catch (e) {
    console.error('Error de conexión al subir el logo:', e);
    alert('Error de conexión al subir el logo');
  }
}

// --- CONFIG GLOBAL ---
async function guardarConfigGlobal() {
  const body = {
    brand_name: document.getElementById('config-brand').value,
    footer_legal: document.getElementById('config-footer').value,
    contacto_telefono: document.getElementById('config-telefono').value,
    contacto_direccion: document.getElementById('config-direccion').value,
    redes_facebook: document.getElementById('config-facebook').value,
    redes_youtube: document.getElementById('config-youtube').value,
    redes_tiktok: document.getElementById('config-tiktok').value,
    // ✅ NUEVO: Guardar Yape
    yape_numero: document.getElementById('config-yape-numero')?.value || '',
    yape_titular: document.getElementById('config-yape-titular')?.value || ''
  };
  console.log('📤 Enviando a /api/admin/config:', JSON.stringify(body, null, 2));
  try {
    const res = await fetch('/api/admin/config', {
      method: 'POST',
      headers: { 'x-admin-key': adminKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (res.ok) {
      alert('✅ Configuración, contacto y redes guardados correctamente');
      actualizarSidebarMarca(body.brand_name, globalData.config?.logo_marca);
      await cargarDatosGlobales();
    } else {
      const data = await res.json().catch(() => ({}));
      alert('❌ Error:\n' + (data.error || 'HTTP ' + res.status));
    }
  } catch (e) {
    alert('Error de conexión');
  }
}

async function leerError(res) {
  try {
    const data = await res.json();
    return data.error || `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status} - Error desconocido`;
  }
}