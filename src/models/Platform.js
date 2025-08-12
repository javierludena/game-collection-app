const db = require('../config/database');
const { v4: uuidv4 } = require('uuid');

class Platform {
  constructor(data = {}) {
    this.id = data.id || null;
    this.name = data.name;
    this.manufacturer = data.manufacturer;
    this.releaseYear = data.release_year;
    this.createdAt = data.created_at;
    this.updatedAt = data.updated_at;
  }

  static async findAll() {
    const query = `
      SELECT p.*, 
             COUNT(ci.id) as items_count,
             COUNT(CASE WHEN cat.name = 'Games' THEN 1 END) as games_count
      FROM platforms p
      LEFT JOIN collection_items ci ON p.id = ci.platform_id
      LEFT JOIN categories cat ON ci.category_id = cat.id
      GROUP BY p.id, p.name, p.manufacturer, p.release_year, p.created_at, p.updated_at
      ORDER BY p.name
    `;
    
    const result = await db.query(query);
    return result.rows.map(row => new Platform(row));
  }

  static async findById(id) {
    const query = 'SELECT * FROM platforms WHERE id = $1';
    const result = await db.query(query, [id]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return new Platform(result.rows[0]);
  }

  static async findByName(name) {
    const query = 'SELECT * FROM platforms WHERE LOWER(name) = LOWER($1)';
    const result = await db.query(query, [name]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return new Platform(result.rows[0]);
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
      INSERT INTO platforms (id, name, manufacturer, release_year)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `;
    
    const values = [this.id, this.name, this.manufacturer, this.releaseYear];
    const result = await db.query(query, values);
    
    Object.assign(this, result.rows[0]);
    return this;
  }

  async update() {
    const query = `
      UPDATE platforms 
      SET name = $2, manufacturer = $3, release_year = $4, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
    `;
    
    const values = [this.id, this.name, this.manufacturer, this.releaseYear];
    const result = await db.query(query, values);
    
    Object.assign(this, result.rows[0]);
    return this;
  }

  async delete() {
    const query = 'DELETE FROM platforms WHERE id = $1 RETURNING *';
    const result = await db.query(query, [this.id]);
    return result.rows[0];
  }

  static async getAnalysis() {
    const query = `
      SELECT 
        p.name as platform_name,
        p.manufacturer,
        COUNT(ci.id) as total_items,
        COUNT(CASE WHEN c.name = 'Games' THEN 1 END) as games_count,
        COUNT(CASE WHEN c.name = 'Game Accessories' OR c.name = 'Controllers' THEN 1 END) as accessories_count,
        COUNT(CASE WHEN ci.ownership_condition IN ('CIB', 'New') AND c.name = 'Games' THEN 1 END) as cib_games,
        COALESCE(
          ROUND(
            (COUNT(CASE WHEN ci.ownership_condition IN ('CIB', 'New') AND c.name = 'Games' THEN 1 END)::DECIMAL / 
            NULLIF(COUNT(CASE WHEN c.name = 'Games' THEN 1 END), 0)) * 100, 0
          ), 0
        ) as cib_percentage,
        SUM(COALESCE(ci.estimated_value, 0)) as total_value
      FROM platforms p
      LEFT JOIN collection_items ci ON p.id = ci.platform_id
      LEFT JOIN categories c ON ci.category_id = c.id
      GROUP BY p.id, p.name, p.manufacturer
      HAVING COUNT(ci.id) > 0
      ORDER BY games_count DESC
    `;
    
    const result = await db.query(query);
    return result.rows;
  }

  toJSON() {
    return {
      id: this.id,
      name: this.name,
      manufacturer: this.manufacturer,
      releaseYear: this.releaseYear,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}

module.exports = Platform;