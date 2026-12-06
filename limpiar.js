import { db } from './src/config/database.js';

async function limpiarBaseDeDatos() {
  console.log('⚠️  Iniciando limpieza de base de datos...');

  try {
    // 1. Borrar todos los tickets (que dependen de los sorteos y clientes)
    await db.execute('DELETE FROM tickets');
    console.log('✅ Tickets eliminados.');

    // 2. Borrar los pagos pendientes (para evitar errores de referencia)
    await db.execute('DELETE FROM pagos_pendientes');
    await db.execute('DELETE FROM pagos_recibidos');
    console.log('✅ Registros de pagos eliminados.');

    // 3. Borrar los sorteos
    await db.execute('DELETE FROM sorteos');
    console.log('✅ Sorteos eliminados.');

    // 4. Borrar SOLO los clientes (los que tienen la contraseña 'guest')
    // Dejamos intactos a los usuarios reales y al admin
    await db.execute("DELETE FROM users WHERE password = 'guest'");
    console.log('✅ Clientes (invitados) eliminados.');

    console.log('🎉 ¡Base de datos limpiada correctamente!');
  } catch (error) {
    console.error('❌ Error al limpiar la base de datos:', error.message);
  }
}

limpiarBaseDeDatos();