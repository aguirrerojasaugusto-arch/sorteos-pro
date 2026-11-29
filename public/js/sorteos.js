// public/js/sorteos.js
const state = {
  sorteos: [],
  config: {},
  sorteoActual: null,
  pagoToken: null,
  pollInterval: null
};

// 1. Cargar Datos del Backend
async function cargarDatos() {
  try {
    const res = await fetch('/api/public/bootstrap?t=' + Date.now());
    const data = await res.json();
    state.sorteos = data.sorteos || [];
    state.config = data.config || {};

    // Renderizar Banner (Con imagen por defecto si falla)
    const bannerCont = document.getElementById('banner-rotativo');
    if (bannerCont) {
      if (data.banners && data.banners.length > 0) {
        // ✅ ARREGLO: Agregado class="active"
        bannerCont.innerHTML = `<img src="${data.banners[0].url_imagen}" class="active" style="width:100%; height:100%; object-fit:contain;">`;
      } else if (state.sorteos.length > 0 && state.sorteos[0].imagen) {
        // Si no hay banners, usar la imagen del primer sorteo
        // ✅ ARREGLO: Agregado class="active"
        bannerCont.innerHTML = `<img src="${state.sorteos[0].imagen}" class="active" style="width:100%; height:100%; object-fit:contain;">`;
      } else {
        bannerCont.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#999;">Sin banners disponibles</div>`;
      }
    }

    // Renderizar Promos Laterales (Simplificado)
    const promosTrack = document.getElementById('promos-track');
    if (promosTrack && data.promos_laterales) {
      promosTrack.innerHTML = data.promos_laterales.map(p => `
        <div class="promo-card" style="margin-bottom: 10px;">
          <img src="${p.url_imagen}">
          <div class="promo-fecha">${p.fecha || ''}</div>
        </div>
      `).join('');
    }

    renderizarTarjetas();
  } catch (e) {
    console.error('❌ Error al cargar datos:', e);
  }
}

// 2. Renderizar Tarjetas de Sorteos
function renderizarTarjetas() {
  const grid = document.getElementById('grid-sorteos');
  if (!grid) return;
  grid.innerHTML = '';
  
  state.sorteos.forEach(s => {
    const card = document.createElement('div');
    card.className = 'card-sorteo';
    const fecha = s.fecha_sorteo ? new Date(s.fecha_sorteo).toLocaleDateString('es-PE') : 'Próximamente';
    
    card.innerHTML = `
      ${s.imagen ? `<img src="${s.imagen}" class="card-img" alt="${s.nombre}">` : '<div class="card-img" style="background:#eee;"></div>'}
      <div class="card-content">
        <h3 class="card-title">${s.nombre}</h3>
        <div class="card-pozo">${s.premio_descripcion || s.subtitulo || ''}</div>
        <div class="card-precio">Cierra: ${fecha}<br>Ticket: S/ ${s.precio_jugada}</div>
        <button class="btn-participar" onclick="abrirModal(${s.id})">Participar</button>
      </div>
    `;
    grid.appendChild(card);
  });
}

// 3. Abrir Modal (Botón Participar)
window.abrirModal = function(id) {
  state.sorteoActual = state.sorteos.find(s => s.id === id);
  if (!state.sorteoActual) return;
  
  document.getElementById('modal-titulo').textContent = `Participar: ${state.sorteoActual.nombre}`;
  document.getElementById('precio-unitario').textContent = state.sorteoActual.precio_jugada;
  document.getElementById('inp-cantidad').value = 1;
  actualizarTotal();

  // Llenar los datos de Yape en las instrucciones
  document.getElementById('pago-numero').textContent = state.config?.yape_numero || '993 897 647';
  document.getElementById('pago-nombre').textContent = state.config?.yape_titular || 'Artesanía Mariposita';

  // Limpiar form
  document.getElementById('inp-dni').value = '';
  document.getElementById('inp-celular').value = '';
  document.getElementById('inp-nombres').value = '';
  document.getElementById('inp-apellidos').value = '';
  document.getElementById('dni-status').textContent = '';
  document.getElementById('dni-status').className = 'status-badge';
  
  // Reset UI
  document.getElementById('form-compra').classList.remove('hidden');
  document.getElementById('validacion-pago').classList.add('hidden');
  document.getElementById('resultado-compra').classList.add('hidden');
  
  // Limpiar campos de validación (código 3d y mensajes)
  const msgCodigo = document.getElementById('msg-codigo');
  if (msgCodigo) msgCodigo.textContent = '';
  const inpCodigo = document.getElementById('inp-codigo-3d');
  if (inpCodigo) inpCodigo.value = '';
  
  document.getElementById('modal-compra').classList.remove('hidden');
  document.getElementById('modal-compra').classList.add('active');
};

window.cerrarModalCompra = function() {
  document.getElementById('modal-compra').classList.add('hidden');
  document.getElementById('modal-compra').classList.remove('active');
  if (state.pollInterval) clearInterval(state.pollInterval);
};

// 4. Controles de cantidad
document.getElementById('btn-menos')?.addEventListener('click', () => {
  const inp = document.getElementById('inp-cantidad');
  if (inp.value > 1) { inp.value--; actualizarTotal(); }
});
document.getElementById('btn-mas')?.addEventListener('click', () => {
  const inp = document.getElementById('inp-cantidad');
  if (inp.value < 20) { inp.value++; actualizarTotal(); }
});

function actualizarTotal() {
  if (!state.sorteoActual) return;
  const cant = Number(document.getElementById('inp-cantidad').value);
  const total = (state.sorteoActual.precio_jugada * cant).toFixed(2);
  document.getElementById('total-amount').textContent = total;
}

// 5. Autocompletado por DNI
let dniTimer;
document.getElementById('inp-dni')?.addEventListener('input', (e) => {
  const dni = e.target.value.trim();
  const status = document.getElementById('dni-status');
  if (dni.length < 8) {
    status.textContent = '';
    status.className = 'status-badge';
    return;
  }
  
  status.textContent = 'Buscando...';
  status.className = 'status-badge buscando';
  
  clearTimeout(dniTimer);
  dniTimer = setTimeout(async () => {
    try {
      const res = await fetch(`/api/public/cliente/${dni}`);
      const data = await res.json();
      if (data.encontrado) {
        document.getElementById('inp-nombres').value = data.datos.nombres || '';
        document.getElementById('inp-apellidos').value = data.datos.apellidos || '';
        document.getElementById('inp-celular').value = data.datos.celular || '';
        document.getElementById('inp-departamento').value = data.datos.departamento || '';
        status.textContent = '✓ Registrado';
        status.className = 'status-badge encontrado';
      } else {
        status.textContent = '✗ Nuevo';
        status.className = 'status-badge nuevo';
      }
    } catch {
      status.textContent = 'Error';
      status.className = 'status-badge';
    }
  }, 500);
});

// 6. Submit Form (Crear Pago Pendiente)
document.getElementById('form-compra')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = document.querySelector('.btn-confirmar');
  btn.disabled = true;
  btn.textContent = 'Procesando...';

  const body = {
    sorteo_id: state.sorteoActual.id,
    cliente_dni: document.getElementById('inp-dni').value.trim(),
    cliente_nombre: `${document.getElementById('inp-nombres').value.trim()} ${document.getElementById('inp-apellidos').value.trim()}`.trim(),
    cliente_telefono: document.getElementById('inp-celular').value.trim(),
    cliente_departamento: document.getElementById('inp-departamento').value,
    cantidad_tickets: Number(document.getElementById('inp-cantidad').value),
    cantidad_sorteos: 1
  };

  try {
    const res = await fetch('/api/public/pago-pendiente', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    state.pagoToken = data.token;
    
    // Pasar a la pantalla de validación
    document.getElementById('form-compra').classList.add('hidden');
    document.getElementById('validacion-pago').classList.remove('hidden');
    
    // Pintar los datos mágicos (monto exacto)
    document.getElementById('val-total').textContent = data.monto_total.toFixed(2);
    document.getElementById('val-numero').textContent = data.yape_numero;
    document.getElementById('val-nombre').textContent = data.yape_titular;

    iniciarPolling(data.expira_en);
  } catch (err) {
    alert(err.message || 'Error al iniciar compra');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Confirmar Compra';
  }
});

// 7. Polling y Temporizador (Cada 3 segundos)
function iniciarPolling(expiraEn) {
  const tiempoEl = document.getElementById('val-tiempo');
  const estadoEl = document.getElementById('val-estado');
  let expiraTs = new Date(expiraEn.replace(' ', 'T') + 'Z').getTime();
  
  let inicioTs = Date.now();
  let isManualEnabled = false;

  state.pollInterval = setInterval(async () => {
    const restante = Math.max(0, expiraTs - Date.now());
    const min = Math.floor(restante / 60000);
    const seg = Math.floor((restante % 60000) / 1000);
    tiempoEl.textContent = `${min.toString().padStart(2, '0')}:${seg.toString().padStart(2, '0')}`;

    if (restante <= 0) {
      clearInterval(state.pollInterval);
      estadoEl.textContent = '❌ El tiempo expiró. Intenta de nuevo.';
      estadoEl.style.color = 'red';
      return;
    }

    // Si pasan 30 segundos, habilitar respaldo manual (Subir captura)
    if (Date.now() - inicioTs > 30000 && !isManualEnabled) {
      isManualEnabled = true;
      estadoEl.innerHTML = '⚠️ El SMS está tardando. Sube tu captura para validación manual.';
      estadoEl.style.color = 'orange';
      document.getElementById('comprobante-opcional').style.display = 'block';
    }

    // Consultar al backend
    try {
      const res = await fetch(`/api/public/pago-pendiente/${state.pagoToken}/status`);
      const data = await res.json();
      
      const estadoUpper = (data.estado || '').toUpperCase();
      
      if (estadoUpper === 'VALIDADO' || estadoUpper === 'CONCILIADO_MANUALMENTE') {
        clearInterval(state.pollInterval);
        mostrarExito(data.tickets || []);
      } else if (estadoUpper === 'REVISION_MANUAL') {
        estadoEl.innerHTML = '🔍 El administrador está revisando tu captura. Espera un momento...';
        estadoEl.style.color = '#2196f3';
        // Ocultar el input de subir para que no suba otra vez
        document.getElementById('comprobante-opcional').style.display = 'none'; 
      }
    } catch (err) {
      console.log('Polling error...', err);
    }
  }, 3000);
}

// 8. Subir Comprobante (Opcional)
document.getElementById('btn-subir-comprobante')?.addEventListener('click', async () => {
  const fileInput = document.getElementById('inp-comprobante-validacion');
  const statusEl = document.getElementById('comprobante-status');
  if (!fileInput.files[0]) {
    statusEl.textContent = '⚠️ Selecciona un archivo primero';
    return;
  }

  const formData = new FormData();
  formData.append('comprobante', fileInput.files[0]);

  statusEl.textContent = '⏳ Subiendo captura...';
  statusEl.style.color = 'orange';

  try {
    const res = await fetch(`/api/public/pago-pendiente/${state.pagoToken}/comprobante`, {
      method: 'POST',
      body: formData
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    
    // ✅ Detenemos el polling y mostramos la pantalla de revisión manual
    if (state.pollInterval) clearInterval(state.pollInterval);
    mostrarPantallaRevisionManual();
    
  } catch (err) {
    statusEl.textContent = '❌ ' + err.message;
    statusEl.style.color = 'red';
  }
});

// 8.5 Validación Manual por Código de 3 Dígitos
document.getElementById('btn-validar-codigo')?.addEventListener('click', async () => {
  const input = document.getElementById('inp-codigo-3d');
  const btn = document.getElementById('btn-validar-codigo');
  const msg = document.getElementById('msg-codigo');
  const codigo = input.value.trim();

  if (!/^\d{3}$/.test(codigo)) {
    msg.textContent = '⚠️ Ingresa exactamente 3 dígitos numéricos.';
    msg.style.color = 'orange';
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Validando...';
  msg.textContent = '🔍 Consultando con el banco...';
  msg.style.color = '#2196f3';

  try {
    const res = await fetch(`/api/public/pago-pendiente/${state.pagoToken}/codigo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codigo_3d: codigo })
    });
    const data = await res.json();
    
    if (!res.ok) throw new Error(data.error || 'Código incorrecto');

    if (data.estado === 'validado') {
      msg.textContent = '✅ ¡Código correcto! Pago validado.';
      msg.style.color = 'green';
      clearInterval(state.pollInterval);
      mostrarExito(data.tickets || []);
    } else if (data.estado === 'verificando') {
      msg.textContent = `⏳ ${data.message}`;
      msg.style.color = '#2196f3';
      input.value = '';
    }
  } catch (err) {
    msg.textContent = '❌ ' + err.message;
    msg.style.color = 'red';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Validar Código';
  }
});

// 9. Pantalla Verde de Éxito (Validación Automática)
function mostrarExito(tickets) {
  document.getElementById('validacion-pago').classList.add('hidden');
  const resDiv = document.getElementById('resultado-compra');
  resDiv.classList.remove('hidden');
  
  let ticketsHtml = tickets.map(t => `<li><strong>Ticket:</strong> ${t.codigo_ticket}</li>`).join('');
  
  resDiv.innerHTML = `
    <div style="text-align:center; padding: 20px;">
      <h2 style="color: #007B4B; font-size: 2rem;">✅ ¡Pago Confirmado!</h2>
      <p>Tu compra ha sido validada exitosamente por el sistema.</p>
      <div style="background: #f0f0f0; padding: 15px; border-radius: 8px; margin: 15px 0; text-align: left;">
        <h3>Tus tickets:</h3>
        <ul>${ticketsHtml}</ul>
      </div>
      <button class="btn-confirmar" onclick="cerrarModalCompra()" style="margin-top: 15px; background: #007B4B;">Cerrar</button>
    </div>
  `;
}

// ✅ Pantalla para cuando el pago queda en revisión manual (sin esperar 2 horas)
function mostrarPantallaRevisionManual() {
  document.getElementById('validacion-pago').classList.add('hidden');
  const resDiv = document.getElementById('resultado-compra');
  resDiv.classList.remove('hidden');
  
  resDiv.innerHTML = `
    <div style="text-align:center; padding: 20px;">
      <h2 style="color: #856404; font-size: 1.8rem;">📋 Pago en Revisión</h2>
      <p style="margin: 15px 0; color: #333;">Tu comprobante ha sido enviado exitosamente.</p>
      
      <div style="background: #fff3cd; padding: 15px; border-radius: 8px; font-size: 14px; border: 1px solid #ffeeba; text-align: left; margin-bottom: 15px;">
        <p style="margin-bottom: 10px;">Un administrador revisará tu pago a la brevedad (generalmente al finalizar el día).</p>
        <p><strong>¿Cómo saber si fue aprobado?</strong><br>
        Ve a la página principal e ingresa tu DNI en el buscador <strong>"Consulta tus Tickets"</strong>. Si tus números ya aparecen ahí, ¡tu compra fue validada!</p>
      </div>
      
      <button class="btn-confirmar" onclick="cerrarModalCompra()" style="margin-top: 15px; background: #333;">Entendido</button>
    </div>
  `;
}

// 10. Mover las flechas del carrusel
window.scrollSorteos = function(dir) {
  const wrapper = document.querySelector('.carrusel-sorteos-wrapper');
  if (wrapper) wrapper.scrollBy({ left: dir * 300, behavior: 'smooth' });
};

// Iniciar todo
document.addEventListener('DOMContentLoaded', cargarDatos);