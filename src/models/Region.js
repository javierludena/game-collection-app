const db = require('../config/database');
const { v4: uuidv4 } = require('uuid');

class Region {
  constructor(data = {}) {
    this.id = data.id || null;
    this.name = data.name;
    this.code = data.code;
    this.createdAt = data.created_at;
  }

  static async findAll() {
    const query = `
      SELECT r.*, COUNT(ci.id) as items_count
      FROM regions r
      LEFT JOIN collection_items ci ON r.id = ci.region_id
      GROUP BY r.id, r.name, r.code, r.created_at
      ORDER BY r.name
    `;
    
    const result = await db.query(query);
    return result.rows.map(row => new Region(row));
  }

  static async findById(id) {
    const query = 'SELECT * FROM regions WHERE id = $1';
    const result = await db.query(query, [id]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return new Region(result.rows[0]);
  }

  static async findByCode(code) {
    const query = 'SELECT * FROM regions WHERE LOWER(code) = LOWER($1)';
    const result = await db.query(query, [code]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return new Region(result.rows[0]);
  }

  async save() {
    if (this.id) {
      return this.update();
    } else {
      return this.create();
    }
  }

  async create() {
    this.id = uuidv4();
    const query = `
      INSERT INTO regions (id, name, code)
      VALUES ($1, $2, $3)
      RETURNING *
    `;
    
    const values = [this.id, this.name, this.code];
    const result = await db.query(query, values);
    
    Object.assign(this, result.rows[0]);
    return this;
  }

  async update() {
    const query = `
      UPDATE regions 
      SET name = $2, code = $3
      WHERE id = $1
      RETURNING *
    `;
    
    const values = [this.id, this.name, this.code];
    const result = await db.query(query, values);
    
    Object.assign(this, result.rows[0]);
    return this;
  }

  async delete() {
    const query = 'DELETE FROM regions WHERE id = $1 RETURNING *';
    const result = await db.query(query, [this.id]);
    return result.rows[0];
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      code: this.code,
      createdAt: this.createdAt
    };
  }
}

module.exports = Region;