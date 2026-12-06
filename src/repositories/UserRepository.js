import { db } from '../config/database.js';

export class UserRepository {
  constructor(database = db) { 
    this.db = database; 
  }

  async findByEmail(email) {
    const res = await this.db.execute({ 
      sql: 'SELECT * FROM users WHERE email = ?', 
      args: [email] 
    });
    return res.rows[0] || null;
  }

  async findById(id) {
    const res = await this.db.execute({ 
      sql: 'SELECT * FROM users WHERE id = ?', 
      args: [id] 
    });
    return res.rows[0] || null;
  }

  async findByDni(dni) {
    const res = await this.db.execute({ 
      sql: 'SELECT nombre, dni, telefono, departamento FROM users WHERE dni = ?', 
      args: [dni] 
    });
    return res.rows[0] || null;
  }

  async saveOrUpdateClient(dni, nombreCompleto, telefono, departamento) {
    const emailTemp = `cliente_${dni}@juegayana.temp`;
    await this.db.execute({
      sql: `INSERT INTO users (nombre, email, password, dni, telefono, departamento) 
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(dni) DO UPDATE SET 
            nombre = excluded.nombre,
            telefono = COALESCE(NULLIF(excluded.telefono, ''), users.telefono),
            departamento = COALESCE(NULLIF(excluded.departamento, ''), users.departamento)`,
      args: [nombreCompleto, emailTemp, 'guest', dni, telefono || '', departamento || '']
    });
  }

  async create(data) {
    const res = await this.db.execute({
      sql: `INSERT INTO users (email, password, nombre, dni, telefono) 
            VALUES (?,?,?,?,?) RETURNING id`,
      args: [data.email, data.password_hash, data.nombre, data.dni, data.telefono || null]
    });
    return await this.findById(res.rows[0].id);
  }

  async updateSaldo(id, nuevoSaldo) {
    return await this.db.execute({ 
      sql: 'UPDATE users SET saldo = ? WHERE id = ?', 
      args: [nuevoSaldo, id] 
    });
  }

  async getAll() {
    // ✅ MODIFICADO: Filtramos para que solo traiga usuarios reales (no los 'guest' creados en ventas presenciales)
    const res = await this.db.execute(
      "SELECT id, email, nombre, dni, telefono, saldo, creado_en FROM users WHERE password != 'guest' ORDER BY id DESC"
    );
    return res.rows;
  }

  // ✅ NUEVO: Obtener todos los clientes (que no sean admin ni cuentas especiales)
  async getAllClients() {
    const res = await this.db.execute(
      "SELECT id, nombre, dni, telefono, departamento, creado_en FROM users WHERE dni IS NOT NULL AND dni != '' ORDER BY creado_en DESC"
    );
    return res.rows;
  }

  // ✅ NUEVO: Actualizar datos de un cliente
  async updateClient(dni, data) {
    await this.db.execute({
      sql: `UPDATE users 
            SET nombre = ?, telefono = ?, departamento = ?
            WHERE dni = ?`,
      args: [data.nombre, data.telefono, data.departamento, dni]
    });
  }

  // ✅ NUEVO: Eliminar un cliente
  async deleteClient(dni) {
    await this.db.execute({
      sql: `DELETE FROM users WHERE dni = ?`,
      args: [dni]
    });
  }
}