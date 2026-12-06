import { db } from './src/config/database.js';

async function limpiarBaseDeDatos() {
  console.log('⚠️  Iniciando limpieza PROFUNDA de base de datos...');

  try {
    // 1. Borrar todos los tickets
    await db.execute('DELETE FROM tickets');
    console.log('✅ Tickets eliminados.');

    // 2. Borrar los pagos pendientes y recibidos
    await db.execute('DELETE FROM pagos_pendientes');
    await db.execute('DELETE FROM pagos_recibidos');
    console.log('✅ Registros de pagos eliminados.');

    // 3. Borrar los sorteos
    await db.execute('DELETE FROM sorteos');
    console.log('✅ Sorteos eliminados.');

    // 4. Borrar SOLO los clientes usando su correo temporal
    // Esto es infalible, porque el sistema les asigna ese correo a los clientes presenciales.
    await db.execute("DELETE FROM users WHERE email LIKE '%@juegayana.temp'");
    console.log('✅ Clientes (invitados) eliminados de la base de datos.');

    // 5. Verificación final
    const check = await db.execute("SELECT COUNT(*) as count FROM users WHERE email LIKE '%@juegayana.temp'");
    console.log(`📊 Clientes restantes: ${check.rows[0].count}`);

    console.log('🎉 ¡Base de datos limpiada correctamente!');
  } catch (error) {
    console.error('❌ Error al limpiar la base de datos:', error.message);
  }
}

limpiarBaseDeDatos();