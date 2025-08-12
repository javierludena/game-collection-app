const db = require('../config/database');
const { v4: uuidv4 } = require('uuid');

class Category {
  constructor(data = {}) {
    this.id = data.id || null;
    this.name = data.name;
    this.createdAt = data.created_at;
  }

  static async findAll() {
    const query = `
      SELECT c.*, COUNT(ci.id) as items_count
      FROM categories c
      LEFT JOIN collection_items ci ON c.id = ci.category_id
      GROUP BY c.id, c.name, c.created_at
      ORDER BY c.name
    `;
    
    const result = await db.query(query);
    return result.rows.map(row => new Category(row));
  }

  static async findById(id) {
    const query = 'SELECT * FROM categories WHERE id = $1';
    const result = await db.query(query, [id]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return new Category(result.rows[0]);
  }

  static async findByName(name) {
    const query = 'SELECT * FROM categories WHERE LOWER(name) = LOWER($1)';
    const result = await db.query(query, [name]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return new Category(result.rows[0]);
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
      INSERT INTO categories (id, name)
      VALUES ($1, $2)
      RETURNING *
    `;
    
    const values = [this.id, this.name];
    const result = await db.query(query, values);
    
    Object.assign(this, result.rows[0]);
    return this;
  }

  async update() {
    const query = `
      UPDATE categories 
      SET name = $2
      WHERE id = $1
      RETURNING *
    `;
    
    const values = [this.id, this.name];
    const result = await db.query(query, values);
    
    Object.assign(this, result.rows[0]);
    return this;
  }

  async delete() {
    const query = 'DELETE FROM categories WHERE id = $1 RETURNING *';
    const result = await db.query(query, [this.id]);
    return result.rows[0];
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      createdAt: this.createdAt
    };
  }
}

module.exports = Category;