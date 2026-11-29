export function inicializarBusquedaDNI() {
  const dniInput = document.getElementById('inp-dni');
  if (!dniInput) return;
  
  // Asegurarnos de que al inicio estén editables y limpios
  setCamposClienteEditable(true);

  dniInput.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').slice(0, 8);
    const dni = e.target.value;
    const statusBadge = document.getElementById('dni-status');
    
    if (dni.length < 8) {
      statusBadge.textContent = '';
      statusBadge.className = 'status-badge';
      setCamposClienteEditable(true);
      
      // Limpiar campos si se borra el DNI
      document.getElementById('inp-nombres').value = '';
      document.getElementById('inp-apellidos').value = '';
      document.getElementById('inp-celular').value = '';
      document.getElementById('inp-departamento').value = '';
      return;
    }
    
    statusBadge.textContent = 'Buscando...';
    statusBadge.className = 'status-badge buscando';
    setCamposClienteEditable(false);
    
    clearTimeout(window.dniDebounceTimer);
    window.dniDebounceTimer = setTimeout(() => buscarClientePorDni(dni), 500);
  });
}

async function buscarClientePorDni(dni) {
  const statusBadge = document.getElementById('dni-status');
  try {
    const res = await fetch(`/api/public/cliente/${dni}`);
    const data = await res.json();
    
    if (data.encontrado) {
      document.getElementById('inp-nombres').value = (data.datos.nombres || '').toUpperCase();
      document.getElementById('inp-apellidos').value = (data.datos.apellidos || '').toUpperCase();
      document.getElementById('inp-celular').value = (data.datos.celular || '').toUpperCase();
      
      const selectDepto = document.getElementById('inp-departamento');
      if (data.datos.departamento) {
        selectDepto.value = (data.datos.departamento || '').toUpperCase();
        statusBadge.textContent = '✓ Registrado';
        statusBadge.className = 'status-badge encontrado';
        setCamposClienteEditable(false);
      } else {
        selectDepto.value = '';
        statusBadge.textContent = '✓ Registrado (falta Departamento)';
        statusBadge.className = 'status-badge nuevo';
        setCamposClienteEditable(false);
        // Excepción: Si falta el departamento, lo dejamos habilitado para que lo elija
        selectDepto.disabled = false;
        selectDepto.style.backgroundColor = '#fff';
        selectDepto.style.cursor = 'pointer';
        selectDepto.focus();
      }
    } else {
      statusBadge.textContent = '✗ Nuevo (Se guardará)';
      statusBadge.className = 'status-badge nuevo';
      setCamposClienteEditable(true);
    }
  } catch (error) {
    console.error('Error al buscar cliente:', error);
    statusBadge.textContent = 'Error de red';
    setCamposClienteEditable(true);
  }
}

export function setCamposClienteEditable(esEditable) {
  const inputsText = ['inp-nombres', 'inp-apellidos', 'inp-celular'];
  
  inputsText.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.readOnly = !esEditable;
      // ✅ Feedback visual para que se note que está bloqueado
      el.style.backgroundColor = esEditable ? '#fff' : '#f0f0f0';
      el.style.color = esEditable ? '#333' : '#666';
      el.style.cursor = esEditable ? 'text' : 'not-allowed';
      el.style.borderColor = esEditable ? '#ccc' : '#bbb';
    }
  });

  const selectDepto = document.getElementById('inp-departamento');
  if (selectDepto) {
    selectDepto.disabled = !esEditable;
    // ✅ Feedback visual para el select
    selectDepto.style.backgroundColor = esEditable ? '#fff' : '#f0f0f0';
    selectDepto.style.color = esEditable ? '#333' : '#666';
    selectDepto.style.cursor = esEditable ? 'pointer' : 'not-allowed';
    selectDepto.style.borderColor = esEditable ? '#ccc' : '#bbb';
  }
}