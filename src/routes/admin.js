import express from 'express';
import { AppRepository } from '../repositories/AppRepository.js';
import { UserRepository } from '../repositories/UserRepository.js';
import { WalletRepository } from '../repositories/WalletRepository.js';
import { WalletService } from '../services/WalletService.js';
import { PrizeCalculator } from '../services/PrizeCalculator.js';
import { SorteoService } from '../services/SorteoService.js';
import { db } from '../config/database.js';

const router = express.Router();
const appRepo = new AppRepository(db);
const userRepo = new UserRepository(db);
const walletService = new WalletService(userRepo, new WalletRepository(db));
const prizeCalc = new PrizeCalculator({ appRepo, walletService });
const sorteoService = new SorteoService({ appRepo, walletService, db });

router.get('/dashboard', async (req, res) => {
  try {
    res.json({
      config: await appRepo.getConfig(),
      sorteos: await appRepo.getAllSorteos(),
      tickets: await appRepo.getUltimosTickets(999999),
      carrusel: await appRepo.getCarruselImagenes(),
      bolas_logos: await appRepo.getBolasLogos(),
      banners: await appRepo.getBanners(),
      promos_laterales: await appRepo.getPromosLaterales(),
      usuarios: await userRepo.getAll()
    });
  } catch (e) {
    console.error('❌ Error en /dashboard:', e.message);
    res.status(500).json({ error: e.message });
  }
});

router.post('/config', async (req, res) => {
  try {
    const {
      brand_name, footer_legal,
      contacto_telefono, contacto_direccion,
      redes_facebook, redes_youtube, redes_tiktok,
      logo_marca,
      yape_numero, yape_titular
    } = req.body;
    
    if (brand_name !== undefined) await appRepo.updateConfig('brand_name', brand_name);
    if (footer_legal !== undefined) await appRepo.updateConfig('footer_legal', footer_legal);
    if (contacto_telefono !== undefined) await appRepo.updateConfig('contacto_telefono', contacto_telefono);
    if (contacto_direccion !== undefined) await appRepo.updateConfig('contacto_direccion', contacto_direccion);
    if (redes_facebook !== undefined) await appRepo.updateConfig('redes_facebook', redes_facebook);
    if (redes_youtube !== undefined) await appRepo.updateConfig('redes_youtube', redes_youtube);
    if (redes_tiktok !== undefined) await appRepo.updateConfig('redes_tiktok', redes_tiktok);
    if (logo_marca !== undefined) await appRepo.updateConfig('logo_marca', logo_marca);
    
    if (yape_numero !== undefined) await appRepo.updateConfig('yape_numero', yape_numero);
    if (yape_titular !== undefined) await appRepo.updateConfig('yape_titular', yape_titular);
    
    res.json(await appRepo.getConfig());
  } catch (e) {
    console.error('❌ Error en /config:', e.message);
    res.status(400).json({ error: e.message });
  }
});

router.post('/carrusel', async (req, res) => {
  try {
    const imagenes = Array.isArray(req.body.imagenes) ? req.body.imagenes : [];
    res.json(await appRepo.updateCarruselImagenes(imagenes));
  } catch (e) {
    console.error('❌ Error en /carrusel:', e.message);
    res.status(400).json({ error: e.message });
  }
});

// ✅ MODIFICADO: Ahora soporta arreglo de bolas
router.post('/bolas', async (req, res) => {
  try {
    if (req.body.bolas && Array.isArray(req.body.bolas)) {
      // Nuevo formato: actualizar múltiples bolas
      for (const b of req.body.bolas) {
        await appRepo.updateBolaLogo(b.posicion, b.url_imagen);
      }
      res.json({ ok: true, message: 'Bolas actualizadas' });
    } else if (req.body.posicion !== undefined) {
      // Formato antiguo de compatibilidad: una sola bola
      res.json(await appRepo.updateBolaLogo(req.body.posicion, req.body.url_imagen));
    } else {
      throw new Error('Formato de datos inválido para bolas');
    }
  } catch (e) {
    console.error('❌ Error en /bolas:', e.message);
    res.status(400).json({ error: e.message });
  }
});

router.post('/banners', async (req, res) => {
  try {
    const banners = Array.isArray(req.body.banners) ? req.body.banners : [];
    res.json(await appRepo.updateBanners(banners));
  } catch (e) {
    console.error('❌ Error en /banners:', e.message);
    res.status(400).json({ error: e.message });
  }
});

router.post('/promos-laterales', async (req, res) => {
  try {
    const raw = req.body.promos;
    if (!Array.isArray(raw)) {
      return res.status(400).json({ error: 'El campo "promos" debe ser un array' });
    }
    const promos = raw
      .filter(p => p && typeof p.url_imagen === 'string' && p.url_imagen.trim() !== '')
      .map(p => ({
        url_imagen: p.url_imagen.trim(),
        fecha: (typeof p.fecha === 'string' ? p.fecha.trim() : '')
      }));
    res.json(await appRepo.updatePromosLaterales(promos));
  } catch (e) {
    console.error('❌ Error en /promos-laterales:', e.message);
    res.status(400).json({ error: e.message });
  }
});

router.post('/sorteos', async (req, res) => {
  try {
    res.json(await appRepo.upsertSorteo(req.body));
  } catch (e) {
    console.error('❌ Error en /sorteos:', e.message);
    res.status(400).json({ error: e.message });
  }
});

router.delete('/sorteos/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id) throw new Error('ID de sorteo inválido');

    const tieneVentas = await appRepo.hasTicketsBySorteo(id);
    if (tieneVentas) {
      throw new Error('No se puede eliminar el sorteo porque ya tiene tickets vendidos. Te sugerimos desactivarlo en su lugar.');
    }

    await appRepo.deleteSorteo(id);
    res.json({ ok: true, message: 'Sorteo eliminado correctamente' });
  } catch (e) {
    console.error('❌ Error al eliminar sorteo:', e.message);
    res.status(400).json({ error: e.message });
  }
});

router.post('/resultados', async (req, res) => {
  try {
    res.status(201).json(await prizeCalc.procesarResultado(req.body.sorteo_id, req.body.bolillas, req.body.si_o_si, req.body.boliyapa));
  } catch (e) {
    console.error('❌ Error en /resultados:', e.message);
    res.status(400).json({ error: e.message });
  }
});

router.get('/usuarios', async (req, res) => {
  try {
    res.json(await userRepo.getAll());
  } catch (e) {
    console.error('❌ Error en /usuarios:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ============================================================
// ✅ NUEVAS RUTAS: GESTIÓN DE CLIENTES
// ============================================================
router.get('/clientes', async (req, res) => {
  try {
    res.json(await userRepo.getAllClients());
  } catch (e) {
    console.error('❌ Error en /clientes:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ✅ AQUÍ ESTÁ EL ÚNICO CAMBIO REALIZADO
router.put('/clientes/:dni', async (req, res) => {
  try {
    const { dni } = req.params;
    const { nombre, telefono, departamento } = req.body;
    if (!dni) throw new Error('DNI es requerido');

    // 1. Actualizar la tabla de clientes
    await userRepo.updateClient(dni, { nombre, telefono, departamento });

    // ✅ 2. NUEVO: Actualizar los tickets históricos para que reflejen los nuevos datos
    await db.execute({
      sql: `UPDATE tickets 
            SET cliente_nombre = ?, 
                cliente_telefono = ?, 
                cliente_departamento = ? 
            WHERE cliente_dni = ?`,
      args: [nombre, telefono, departamento, dni]
    });

    res.json({ ok: true, message: 'Cliente y tickets actualizados correctamente' });
  } catch (e) {
    console.error('❌ Error al actualizar cliente:', e.message);
    res.status(400).json({ error: e.message });
  }
});

router.delete('/clientes/:dni', async (req, res) => {
  try {
    const { dni } = req.params;
    if (!dni) throw new Error('DNI es requerido');

    await userRepo.deleteClient(dni);
    res.json({ ok: true, message: 'Cliente eliminado correctamente' });
  } catch (e) {
    console.error('❌ Error al eliminar cliente:', e.message);
    res.status(400).json({ error: e.message });
  }
});

// ============================================================
// ✅ Panel de Revisión Manual de Pagos Yape
// ============================================================
router.get('/pagos/revision-manual', async (req, res) => {
  try {
    const result = await db.execute(`
      SELECT p.*, s.nombre AS sorteo_nombre
      FROM pagos_pendientes p
      LEFT JOIN sorteos s ON s.id = p.sorteo_id
      WHERE p.estado = 'revision_manual'
      ORDER BY p.creado_en DESC
    `);
    res.json({ pagos: result.rows });
  } catch (e) {
    console.error('❌ Error en /pagos/revision-manual:', e.message);
    res.status(500).json({ error: e.message });
  }
});

router.post('/pagos/:token/aprobar', async (req, res) => {
  try {
    const { token } = req.params;
    const pending = await db.execute({ sql: `SELECT * FROM pagos_pendientes WHERE token = ? LIMIT 1`, args: [token] });
    
    if (pending.rows.length === 0) throw new Error('Pago no encontrado');
    const row = pending.rows[0];

    if (row.estado === 'validado' || row.estado === 'CONCILIADO_MANUALMENTE') {
      return res.json({ ok: true, message: 'El pago ya había sido aprobado previamente.' });
    }

    if (row.estado !== 'revision_manual') {
      throw new Error(`No se puede aprobar porque el estado es: ${row.estado}`);
    }

    await sorteoService.validarPagoPendiente(row, 'APROBACION_MANUAL', null);

    await db.execute({
      sql: `UPDATE pagos_pendientes 
            SET estado='CONCILIADO_MANUALMENTE', 
                validado_en=datetime('now'), 
                aprobado_por='admin' 
            WHERE id=?`,
      args: [row.id]
    });

    console.log(`✅ Pago #${row.id} aprobado manualmente por admin (sin restricciones)`);
    res.json({ ok: true, estado: 'CONCILIADO_MANUALMENTE' });
    
  } catch (e) {
    console.error('❌ Error al aprobar pago:', e.message);
    res.status(400).json({ error: e.message });
  }
});

router.post('/pagos/:token/rechazar', async (req, res) => {
  try {
    const { token } = req.params;
    const { operador, motivo } = req.body || {};
    if (!token) throw new Error('Token requerido');

    const pending = await db.execute({
      sql: `SELECT * FROM pagos_pendientes WHERE token = ? LIMIT 1`,
      args: [token]
    });
    if (pending.rows.length === 0) return res.status(404).json({ error: 'Pago no encontrado' });
    const row = pending.rows[0];

    if (row.estado !== 'revision_manual') {
      return res.status(400).json({ error: `No se puede rechazar: estado actual es '${row.estado}'` });
    }

    await db.execute({
      sql: `UPDATE pagos_pendientes SET estado='LIBERADO', motivo_rechazo=?, aprobado_por=? WHERE id=?`,
      args: [motivo || 'Rechazado por operador', operador || 'admin', row.id]
    });

    console.log(`❌ Pago #${row.id} rechazado por ${operador || 'admin'}: ${motivo}`);
    res.json({ ok: true, estado: 'LIBERADO', pago_id: row.id });
  } catch (e) {
    console.error('❌ Error en rechazar:', e.message);
    res.status(500).json({ error: e.message });
  }
});

export default router;