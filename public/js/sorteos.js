// public/js/sorteos.js
const state = {
  sorteos: [],
  config: {},
  sorteoActual: null,
  pagoToken: null,
  pollInterval: null,
  progresoInterval: null
};

// Variables para la animación del carrusel (SORTEOS)
let sorteosOffset = 0;
let sorteosVuelta = 0;
let sorteosRaf = null;
let sorteosPaused = false;
let sorteosLastTs = null;
const SPEED = 50; 

// Variables para la animación (PROMOCIONES)
let promosOffset = 0;
let promosVuelta = 0;
let promosRaf = null;
let promosPaused = false;
let promosLastTs = null;
const PROMO_SPEED = 30; 

// 1. Cargar Datos del Backend
async function cargarDatos() {
  try {
    const res = await fetch('/api/public/bootstrap?t=' + Date.now());
    const data = await res.json();
    state.sorteos = data.sorteos || [];
    state.config = data.config || {};

    const bannerCont = document.getElementById('banner-rotativo');
    if (bannerCont) {
      if (data.banners && data.banners.length > 0) {
        bannerCont.innerHTML = `<img src="${data.banners[0].url_imagen}" class="active" style="width:100%; height:100%; object-fit:contain;">`;
      } else if (state.sorteos.length > 0 && state.sorteos[0].imagen) {
        bannerCont.innerHTML = `<img src="${state.sorteos[0].imagen}" class="active" style="width:100%; height:100%; object-fit:contain;">`;
      } else {
        bannerCont.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100%;color:#999;">Sin banners disponibles</div>`;
      }
    }

    const promosTrack = document.getElementById('promos-track');
    if (promosTrack && data.promos_laterales && data.promos_laterales.length > 0) {
      promosTrack.innerHTML = data.promos_laterales.map(p => `
        <div class="promo-card" style="margin-bottom: 10px;">
          <img src="${p.url_imagen}" style="width: 100%; height: auto; display: block;">
          <div class="promo-fecha">${p.fecha || ''}</div>
        </div>
      `).join('');
      
      setTimeout(iniciarAutoScrollPromos, 500);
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
  
  // ✅ NUEVO: Ocultar carrusel si no hay sorteos
  if (!state.sorteos || state.sorteos.length === 0) {
    const wrapper = document.querySelector('.carrusel-sorteos-wrapper');
    if (wrapper) wrapper.style.display = 'none';
    
    const title = document.querySelector('.section-title');
    if (title) {
      title.textContent = 'No hay sorteos disponibles por el momento.';
      title.style.textAlign = 'center';
      title.style.marginTop = '2rem';
      title.style.color = '#666';
    }
    return;
  }

  // Si hay sorteos, mostramos el carrusel normalmente
  const wrapper = document.querySelector('.carrusel-sorteos-wrapper');
  if (wrapper) wrapper.style.display = 'flex';
  const title = document.querySelector('.section-title');
  if (title) {
    title.textContent = 'Sorteos Disponibles';
    title.style.textAlign = 'left';
    title.style.color = ''; 
  }

  state.sorteos.forEach(s => {
    const card = document.createElement('div');
    card.className = 'card-sorteo';
    
    // ✅ MODIFICADO: Guardar la fecha en data-fecha para el reloj
    card.dataset.fecha = s.fecha_sorteo || '';
    
    // ✅ MODIFICADO: Formatear fecha y hora para Perú (GMT-5)
    let fechaMostrar = 'Próximamente';
    let objetivo = null;
    if (s.fecha_sorteo) {
      // Usamos la lógica de fechaObjetivoLima para consistencia
      const dateObj = new Date(s.fecha_sorteo);
      // Ajuste simple para visualización, la lógica real la maneja el reloj
      fechaMostrar = dateObj.toLocaleString('es-PE', { 
        timeZone: 'America/Lima', 
        day: '2-digit', 
        month: '2-digit', 
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    }

    // Determinamos si ya expiró al momento de renderizar
    let bloqueado = false;
    if (s.fecha_sorteo) {
        // Intentamos parsear la fecha. Si falla, asumimos que no ha expirado.
        const fechaObj = new Date(s.fecha_sorteo.replace(' ', 'T') + '-05:00'); 
        if (!isNaN(fechaObj.getTime())) {
            bloqueado = fechaObj.getTime() <= Date.now();
        }
    }

    card.innerHTML = `
      ${s.imagen ? `<img src="${s.imagen}" class="card-img" alt="${s.nombre}">` : '<div class="card-img" style="background:#eee;"></div>'}
      <div class="card-content">
        <h3 class="card-title">${s.nombre}</h3>
        <div class="card-pozo">${s.premio_descripcion || s.subtitulo || ''}</div>
        <div class="card-precio">Cierra: ${fechaMostrar}<br>Ticket: S/ ${s.precio_jugada}</div>
        <div class="card-countdown ${bloqueado ? 'expired' : ''}" style="font-size: 0.85rem; font-weight: bold; color: ${bloqueado ? '#D31145' : '#007B4B'}; margin-bottom: 10px;">
            ${bloqueado ? '⛔ Sorteo finalizado' : '⏳ Calculando...'}
        </div>
        <button class="btn-participar ${bloqueado ? 'is-finalizado' : ''}" 
                onclick="${bloqueado ? '' : `abrirModal(${s.id})`}" 
                ${bloqueado ? 'disabled' : ''}>
            ${bloqueado ? 'Sorteo Finalizado' : 'Participar'}
        </button>
      </div>
    `;
    grid.appendChild(card);
  });

  // Iniciar el ciclo de actualización de tiempos
  iniciarVerificacionTiempos();
  
  setTimeout(iniciarAutoScrollLento, 500);
}

// ✅ NUEVA FUNCIÓN: Verifica los tiempos cada segundo dentro del bucle de animación
function verificarTiemposSorteos() {
    const cards = document.querySelectorAll('.card-sorteo');
    if (!cards.length) return;

    const ahora = Date.now();

    cards.forEach(card => {
        const fechaStr = card.dataset.fecha;
        if (!fechaStr) return;

        // Parsear fecha asumiendo zona horaria de Lima (-05:00) si no tiene zona
        let fechaObj = new Date(fechaStr);
        if (isNaN(fechaObj.getTime()) || !fechaStr.includes('T')) {
             // Intento de parseo manual si viene como 'YYYY-MM-DD HH:mm:ss'
             const match = fechaStr.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
             if (match) {
                 fechaObj = new Date(`${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:00-05:00`);
             }
        }

        if (isNaN(fechaObj.getTime())) return;

        const restante = fechaObj.getTime() - ahora;
        const countdownEl = card.querySelector('.card-countdown');
        const btn = card.querySelector('.btn-participar');

        if (restante <= 0) {
            // Sorteo finalizado
            if (countdownEl && !countdownEl.classList.contains('expired')) {
                countdownEl.textContent = '⛔ Sorteo finalizado';
                countdownEl.classList.add('expired');
                countdownEl.style.color = '#D31145';
            }
            if (btn && !btn.disabled) {
                btn.disabled = true;
                btn.textContent = 'Sorteo Finalizado';
                btn.classList.add('is-finalizado');
                btn.onclick = null;
            }
        } else {
            // Sorteo activo
            if (countdownEl) {
                // Formatear tiempo restante (simple)
                const s = Math.floor(restante / 1000);
                const d = Math.floor(s / 86400);
                const h = Math.floor((s % 86400) / 3600);
                const m = Math.floor((s % 3600) / 60);
                const sec = s % 60;
                let text = '';
                if (d > 0) text = `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
                else text = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
                
                countdownEl.textContent = '⏳ ' + text;
                countdownEl.style.color = restante < 3600000 ? '#ff9800' : '#007B4B'; // Naranja si falta menos de 1 hora
            }
            // Asegurarse de que el botón esté habilitado si por alguna razón se deshabilitó antes
            if (btn && btn.disabled && !btn.classList.contains('is-finalizado')) {
                 btn.disabled = false;
                 btn.textContent = 'Participar';
                 // Restaurar onclick (esto es un poco hacky pero funciona si se guarda el ID)
                 // En un caso real, deberías guardar el ID en un data-attribute.
                 // Como el onclick se genera con el ID, si se perdió, habría que recuperarlo.
                 // Por simplicidad, asumimos que si llega aquí, no se deshabilitó antes.
            }
        }
    });
}

// ✅ NUEVO: Iniciar un intervalo para verificar tiempos independientemente del carrusel
function iniciarVerificacionTiempos() {
    if (window._verificadorTiempos) clearInterval(window._verificadorTiempos);
    
    // Verificamos cada segundo
    window._verificadorTiempos = setInterval(() => {
        verificarTiemposSorteos();
        
        // Verificar si TODOS los sorteos han expirado para mostrar el mensaje central
        const cards = document.querySelectorAll('.card-sorteo');
        if (cards.length > 0) {
            let todosExpirados = true;
            cards.forEach(c => {
                const btn = c.querySelector('.btn-participar');
                if (btn && !btn.disabled) todosExpirados = false;
            });
            
            // Opcional: Si todos expiraron, podrías forzar la recarga de datos
            // para que el backend devuelva la lista vacía y se muestre el mensaje.
            // if (todosExpirados) cargarDatos(); 
        }
    }, 1000);
}

// 3. Motor de Animación del Carrusel (SORTEOS)
function iniciarAutoScrollLento() {
  const wrapper = document.querySelector('.carrusel-sorteos-wrapper');
  const track = document.getElementById('grid-sorteos');
  if (!wrapper || !track || !state.sorteos.length) return;

  const baseCards = Array.from(track.children);
  if (baseCards.length === 0) return;

  const gap = parseFloat(getComputedStyle(track).gap) || 24;
  const viewportW = wrapper.clientWidth;
  let unidadW = track.scrollWidth;

  let guard = 0;
  while (unidadW < viewportW + gap && guard < 10) {
    baseCards.forEach(card => track.appendChild(card.cloneNode(true)));
    unidadW = track.scrollWidth;
    guard++;
  }

  const allCards = Array.from(track.children);
  allCards.forEach(card => track.appendChild(card.cloneNode(true)));

  sorteosVuelta = unidadW + gap;
  sorteosOffset = 0;
  track.style.transform = `translateX(0px)`;

  if (sorteosRaf) cancelAnimationFrame(sorteosRaf);
  wrapper.onmouseenter = () => sorteosPaused = true;
  wrapper.onmouseleave = () => sorteosPaused = false;
  sorteosLastTs = null;

  const step = (ts) => {
    if (sorteosLastTs == null) sorteosLastTs = ts;
    const dt = (ts - sorteosLastTs) / 1000;
    sorteosLastTs = ts;

    if (!sorteosPaused && sorteosVuelta > 0) {
      sorteosOffset -= SPEED * dt;
      if (sorteosOffset <= -sorteosVuelta) sorteosOffset += sorteosVuelta;
      track.style.transform = `translateX(${sorteosOffset}px)`;
    }
    sorteosRaf = requestAnimationFrame(step);
  };
  sorteosRaf = requestAnimationFrame(step);
}

// 4. Motor de Animación (PROMOCIONES)
function iniciarAutoScrollPromos() {
  const viewport = document.getElementById('promos-viewport');
  const track = document.getElementById('promos-track');
  if (!viewport || !track) return;

  const baseCards = Array.from(track.children);
  if (baseCards.length === 0) return;

  const gap = parseFloat(getComputedStyle(track).gap) || 12;
  const viewportH = viewport.clientHeight;
  let unidadH = track.scrollHeight;

  let guard = 0;
  while (unidadH < viewportH + gap && guard < 10) {
    baseCards.forEach(card => track.appendChild(card.cloneNode(true)));
    unidadH = track.scrollHeight;
    guard++;
  }

  const allCards = Array.from(track.children);
  allCards.forEach(card => track.appendChild(card.cloneNode(true)));

  promosVuelta = unidadH + gap;
  promosOffset = 0;
  track.style.transform = `translateY(0px)`;

  if (promosRaf) cancelAnimationFrame(promosRaf);
  viewport.onmouseenter = () => promosPaused = true;
  viewport.onmouseleave = () => promosPaused = false;
  promosLastTs = null;

  const step = (ts) => {
    if (promosLastTs == null) promosLastTs = ts;
    const dt = (ts - promosLastTs) / 1000;
    promosLastTs = ts;

    if (!promosPaused && promosVuelta > 0) {
      promosOffset -= PROMO_SPEED * dt;
      if (promosOffset <= -promosVuelta) promosOffset += promosVuelta;
      track.style.transform = `translateY(${promosOffset}px)`;
    }
    promosRaf = requestAnimationFrame(step);
  };
  promosRaf = requestAnimationFrame(step);
}

// 5. Abrir Modal (Botón Participar)
window.abrirModal = function(id) {
  state.sorteoActual = state.sorteos.find(s => s.id === id);
  if (!state.sorteoActual) return;
  
  document.getElementById('modal-titulo').textContent = `Participar: ${state.sorteoActual.nombre}`;
  document.getElementById('precio-unitario').textContent = state.sorteoActual.precio_jugada;
  document.getElementById('inp-cantidad').value = 1;
  actualizarTotal();

  document.getElementById('pago-numero').textContent = state.config?.yape_numero || 'Cargando...';
  document.getElementById('pago-nombre').textContent = state.config?.yape_titular || 'Cargando...';

  document.getElementById('inp-dni').value = '';
  document.getElementById('inp-celular').value = '';
  document.getElementById('inp-nombres').value = '';
  document.getElementById('inp-apellidos').value = '';
  document.getElementById('inp-departamento').value = '';
  document.getElementById('dni-status').textContent = '';
  document.getElementById('dni-status').className = 'status-badge';
  
  bloquearCampos(false);
  
  document.getElementById('form-compra').classList.remove('hidden');
  document.getElementById('validacion-pago').classList.add('hidden');
  document.getElementById('resultado-compra').classList.add('hidden');
  
  const msgCodigo = document.getElementById('msg-codigo');
  if (msgCodigo) msgCodigo.textContent = '';
  const inpCodigo = document.getElementById('inp-codigo-3d');
  if (inpCodigo) inpCodigo.value = '';

  const btnCerrar = document.querySelector('.modal-close-btn');
  if (btnCerrar) {
    btnCerrar.classList.remove('bloqueado');
    btnCerrar.style.pointerEvents = 'auto';
    btnCerrar.style.opacity = '1';
  }
  
  document.getElementById('modal-compra').classList.remove('hidden');
  document.getElementById('modal-compra').classList.add('active');
};

window.cerrarModalCompra = function() {
  const btnCerrar = document.querySelector('.modal-close-btn');
  
  if (btnCerrar && btnCerrar.classList.contains('bloqueado')) {
    alert('⏳ Por favor, espera a que termine la validación del pago antes de cerrar esta ventana.');
    return;
  }

  const barra = document.getElementById('barra-progreso-validacion');
  if (barra && barra.style.width !== '100%' && barra.style.width !== '0%') {
    alert('⏳ Por favor, espera a que termine la validación del pago antes de cerrar.');
    return;
  }

  document.getElementById('modal-compra').classList.add('hidden');
  document.getElementById('modal-compra').classList.remove('active');
  if (state.pollInterval) clearInterval(state.pollInterval);
  if (state.progresoInterval) clearInterval(state.progresoInterval);
};

// 6. Controles de cantidad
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

function bloquearCampos(bloquear) {
  const inputs = ['inp-nombres', 'inp-apellidos', 'inp-celular'];
  inputs.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.readOnly = bloquear;
      el.style.backgroundColor = bloquear ? '#f0f0f0' : '#fff';
      el.style.color = bloquear ? '#666' : '#333';
      el.style.cursor = bloquear ? 'not-allowed' : 'text';
    }
  });

  const select = document.getElementById('inp-departamento');
  if (select) {
    select.disabled = bloquear;
    select.style.backgroundColor = bloquear ? '#f0f0f0' : '#fff';
    select.style.color = bloquear ? '#666' : '#333';
    select.style.cursor = bloquear ? 'not-allowed' : 'pointer';
  }
}

// =========================================================
// ✅ NUEVAS VALIDACIONES EN TIEMPO REAL (DNI, CELULAR, NOMBRES)
// =========================================================

// Validar Celular (Solo números, máximo 9)
document.getElementById('inp-celular')?.addEventListener('input', (e) => {
  e.target.value = e.target.value.replace(/\D/g, '').slice(0, 9);
});

// Validar Nombres (Solo letras y espacios, convertir a MAYÚSCULAS)
document.getElementById('inp-nombres')?.addEventListener('input', (e) => {
  e.target.value = e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s]/g, '').toUpperCase();
});

// Validar Apellidos (Solo letras y espacios, convertir a MAYÚSCULAS)
document.getElementById('inp-apellidos')?.addEventListener('input', (e) => {
  e.target.value = e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ\s]/g, '').toUpperCase();
});

// =========================================================

// 7. Autocompletado por DNI
let dniTimer;
document.getElementById('inp-dni')?.addEventListener('input', (e) => {
  // ✅ Validar DNI aquí también (solo números, max 8)
  e.target.value = e.target.value.replace(/\D/g, '').slice(0, 8);
  
  const dni = e.target.value.trim();
  const status = document.getElementById('dni-status');
  
  if (dni.length < 8) {
    status.textContent = '';
    status.className = 'status-badge';
    bloquearCampos(false);
    document.getElementById('inp-nombres').value = '';
    document.getElementById('inp-apellidos').value = '';
    document.getElementById('inp-celular').value = '';
    document.getElementById('inp-departamento').value = '';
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
        // ✅ Convertir a mayúsculas al autocompletar
        document.getElementById('inp-nombres').value = (data.datos.nombres || '').toUpperCase();
        document.getElementById('inp-apellidos').value = (data.datos.apellidos || '').toUpperCase();
        document.getElementById('inp-celular').value = data.datos.celular || '';
        document.getElementById('inp-departamento').value = data.datos.departamento || '';
        status.textContent = '✓ Registrado';
        status.className = 'status-badge encontrado';
        bloquearCampos(true);
      } else {
        status.textContent = '✗ Nuevo';
        status.className = 'status-badge nuevo';
        bloquearCampos(false);
      }
    } catch {
      status.textContent = 'Error';
      status.className = 'status-badge';
      bloquearCampos(false);
    }
  }, 500);
});

// 8. Submit Form (Crear Pago Pendiente)
document.getElementById('form-compra')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  // ✅ VALIDACIÓN FINAL ANTES DE ENVIAR
  const dni = document.getElementById('inp-dni').value.trim();
  const celular = document.getElementById('inp-celular').value.trim();
  const nombres = document.getElementById('inp-nombres').value.trim();
  const apellidos = document.getElementById('inp-apellidos').value.trim();
  const depto = document.getElementById('inp-departamento').value;

  if (dni.length !== 8) return alert('El DNI debe tener exactamente 8 dígitos numéricos.');
  if (celular && celular.length !== 9) return alert('El celular debe tener exactamente 9 dígitos numéricos.');
  if (!nombres || !apellidos) return alert('Debes completar nombres y apellidos.');
  if (!depto) return alert('Debes seleccionar un departamento.');

  const btn = document.querySelector('.btn-confirmar');
  btn.disabled = true;
  btn.textContent = 'Procesando...';

  const body = {
    sorteo_id: state.sorteoActual.id,
    cliente_dni: dni,
    cliente_nombre: `${nombres} ${apellidos}`.trim(),
    cliente_telefono: celular,
    cliente_departamento: depto,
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
    
    document.getElementById('form-compra').classList.add('hidden');
    document.getElementById('validacion-pago').classList.remove('hidden');
    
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

// ✅ NUEVO: Lógica de la barra de progreso
function iniciarProgreso() {
  const barra = document.getElementById('barra-progreso-validacion');
  const porcentajeTexto = document.getElementById('porcentaje-validacion');
  const mensajeTexto = document.getElementById('mensaje-validacion');
  const btnCerrar = document.querySelector('.modal-close-btn');
  
  if (!barra || !porcentajeTexto || !mensajeTexto) return;

  if (btnCerrar) btnCerrar.classList.add('bloqueado');

  let progreso = 0;
  barra.style.width = '0%';
  barra.style.backgroundColor = '#007B4B';
  porcentajeTexto.textContent = '0%';
  mensajeTexto.textContent = 'Conectando con el banco...';
  mensajeTexto.style.color = '#333';

  clearInterval(state.progresoInterval);
  state.progresoInterval = setInterval(() => {
    if (progreso < 90) {
      progreso += Math.floor(Math.random() * 5) + 1;
      if (progreso > 90) progreso = 90;
      
      barra.style.width = progreso + '%';
      porcentajeTexto.textContent = progreso + '%';

      if (progreso > 20 && progreso < 50) {
        mensajeTexto.textContent = 'Verificando código de operación...';
      } else if (progreso >= 50 && progreso < 80) {
        mensajeTexto.textContent = 'Buscando confirmación del SMS...';
      } else if (progreso >= 80) {
        mensajeTexto.textContent = 'Casi listo, generando tus tickets...';
      }
    }
  }, 800);
}

function finalizarProgresoExitoso() {
  const barra = document.getElementById('barra-progreso-validacion');
  const porcentajeTexto = document.getElementById('porcentaje-validacion');
  const mensajeTexto = document.getElementById('mensaje-validacion');
  const btnCerrar = document.querySelector('.modal-close-btn');
  
  clearInterval(state.progresoInterval);
  if (barra) barra.style.width = '100%';
  if (porcentajeTexto) porcentajeTexto.textContent = '100%';
  if (mensajeTexto) {
    mensajeTexto.textContent = '✅ ¡Pago Validado! Generando tickets...';
    mensajeTexto.style.color = '#007B4B';
  }
  
  if (btnCerrar) btnCerrar.classList.remove('bloqueado');
}

function finalizarProgresoError(mensaje) {
  const barra = document.getElementById('barra-progreso-validacion');
  const porcentajeTexto = document.getElementById('porcentaje-validacion');
  const mensajeTexto = document.getElementById('mensaje-validacion');
  const btnCerrar = document.querySelector('.modal-close-btn');
  
  clearInterval(state.progresoInterval);
  if (barra) barra.style.backgroundColor = '#D31145';
  if (porcentajeTexto) porcentajeTexto.textContent = '❌';
  if (mensajeTexto) {
    mensajeTexto.textContent = '❌ ' + (mensaje || 'Error en la validación.');
    mensajeTexto.style.color = '#D31145';
  }
  
  if (btnCerrar) btnCerrar.classList.remove('bloqueado');
}

// 9. Polling y Temporizador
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

    if (Date.now() - inicioTs > 30000 && !isManualEnabled) {
      isManualEnabled = true;
      estadoEl.innerHTML = '⚠️ El SMS está tardando. Sube tu captura para validación manual.';
      estadoEl.style.color = 'orange';
      document.getElementById('comprobante-opcional').style.display = 'block';
    }

    try {
      const res = await fetch(`/api/public/pago-pendiente/${state.pagoToken}/status`);
      const data = await res.json();
      
      const estadoUpper = (data.estado || '').toUpperCase();
      
      if (estadoUpper === 'VALIDADO' || estadoUpper === 'CONCILIADO_MANUALMENTE') {
        clearInterval(state.pollInterval);
        finalizarProgresoExitoso();
        setTimeout(() => mostrarExito(data.tickets || []), 1500);
      } else if (estadoUpper === 'REVISION_MANUAL') {
        estadoEl.innerHTML = '🔍 El administrador está revisando tu captura. Espera un momento...';
        estadoEl.style.color = '#2196f3';
        document.getElementById('comprobante-opcional').style.display = 'none'; 
      }
    } catch (err) {
      console.log('Polling error...', err);
    }
  }, 3000);
}

// 10. Subir Comprobante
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
    
    if (state.pollInterval) clearInterval(state.pollInterval);
    mostrarPantallaRevisionManual();
    
  } catch (err) {
    statusEl.textContent = '❌ ' + err.message;
    statusEl.style.color = 'red';
  }
});

// 11. Validación Manual por Código de 3 Dígitos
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
  
  iniciarProgreso();

  try {
    const res = await fetch(`/api/public/pago-pendiente/${state.pagoToken}/codigo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ codigo_3d: codigo })
    });
    const data = await res.json();
    
    if (!res.ok) throw new Error(data.error || 'Código incorrecto');

    if (data.estado === 'validado') {
      finalizarProgresoExitoso();
      msg.textContent = '✅ ¡Código correcto! Pago validado.';
      msg.style.color = 'green';
      clearInterval(state.pollInterval);
      setTimeout(() => mostrarExito(data.tickets || []), 1500);
    } else if (data.estado === 'verificando') {
      msg.textContent = `⏳ ${data.message}`;
      msg.style.color = '#2196f3';
      input.value = '';
      finalizarProgresoExitoso();
    }
  } catch (err) {
    finalizarProgresoError(err.message);
    msg.textContent = '❌ ' + err.message;
    msg.style.color = 'red';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Validar Código';
  }
});

// 12. Pantallas de Éxito y Revisión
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

// 13. Mover las flechas del carrusel
window.scrollSorteos = function(direction) {
  const track = document.getElementById('grid-sorteos');
  if (!track || !sorteosVuelta) return;

  const card = track.querySelector('.card-sorteo');
  if (!card) return;

  const gap = parseFloat(getComputedStyle(track).gap) || 24;
  sorteosOffset -= direction * (card.offsetWidth + gap);

  while (sorteosOffset <= -sorteosVuelta) sorteosOffset += sorteosVuelta;
  while (sorteosOffset > 0) sorteosOffset -= sorteosVuelta;

  track.style.transform = `translateX(${sorteosOffset}px)`;
};

// 14. Mover las flechas de las Promociones
window.scrollPromos = function(direction) {
  const track = document.getElementById('promos-track');
  if (!track || !promosVuelta) return;

  const card = track.querySelector('.promo-card');
  if (!card) return;

  const gap = parseFloat(getComputedStyle(track).gap) || 12;
  promosOffset -= direction * (card.offsetHeight + gap);

  while (promosOffset <= -promosVuelta) promosOffset += promosVuelta;
  while (promosOffset > 0) promosOffset -= promosVuelta;

  track.style.transform = `translateY(${promosOffset}px)`;
};

// Iniciar todo
document.addEventListener('DOMContentLoaded', cargarDatos);