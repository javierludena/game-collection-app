const db = require('../config/database');
const { v4: uuidv4 } = require('uuid');

class CollectionItem {
  constructor(data = {}) {
    this.id = data.id || null;
    this.title = data.title;
    this.platformId = data.platform_id;
    this.categoryId = data.category_id;
    this.regionId = data.region_id;
    this.publisherId = data.publisher_id;
    this.developerId = data.developer_id;
    this.releaseType = data.release_type || 'Official';
    this.ownershipCondition = data.ownership_condition;
    this.acquisitionDate = data.acquisition_date;
    this.estimatedValue = data.estimated_value;
    this.notes = data.notes;
    this.createdAt = data.created_at;
    this.updatedAt = data.updated_at;

    // Campos relacionados (cuando se hace JOIN)
    this.platformName = data.platform_name;
    this.categoryName = data.category_name;
    this.regionName = data.region_name;
    this.publisherName = data.publisher_name;
    this.developerName = data.developer_name;
  }

  static async findAll(filters = {}, options = {}) {
    let query = `
      SELECT ci.*, 
             p.name as platform_name,
             c.name as category_name,
             r.name as region_name,
             pub.name as publisher_name,
             dev.name as developer_name
      FROM collection_items ci
      LEFT JOIN platforms p ON ci.platform_id = p.id
      LEFT JOIN categories c ON ci.category_id = c.id
      LEFT JOIN regions r ON ci.region_id = r.id
      LEFT JOIN publishers pub ON ci.publisher_id = pub.id
      LEFT JOIN developers dev ON ci.developer_id = dev.id
    `;

    const conditions = [];
    const params = [];
    let paramCount = 0;

    // Filtros
    if (filters.platform_id) {
      conditions.push(`ci.platform_id = $${++paramCount}`);
      params.push(filters.platform_id);
    }

    if (filters.category) {
      conditions.push(`c.name = $${++paramCount}`);
      params.push(filters.category);
    }

    if (filters.ownership_condition) {
      conditions.push(`ci.ownership_condition = $${++paramCount}`);
      params.push(filters.ownership_condition);
    }

    if (filters.search) {
      conditions.push(`ci.title ILIKE $${++paramCount}`);
      params.push(`%${filters.search}%`);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    // Ordenamiento
    const orderBy = options.sort || 'ci.title';
    const order = options.order || 'ASC';
    query += ` ORDER BY ${orderBy} ${order}`;

    // Paginación
    if (options.limit) {
      query += ` LIMIT $${++paramCount}`;
      params.push(options.limit);
      
      if (options.offset) {
        query += ` OFFSET $${++paramCount}`;
        params.push(options.offset);
      }
    }

    const result = await db.query(query, params);
    return result.rows.map(row => new CollectionItem(row));
  }

  static async findById(id) {
    const query = `
      SELECT ci.*, 
             p.name as platform_name,
             c.name as category_name,
             r.name as region_name,
             pub.name as publisher_name,
             dev.name as developer_name
      FROM collection_items ci
      LEFT JOIN platforms p ON ci.platform_id = p.id
      LEFT JOIN categories c ON ci.category_id = c.id
      LEFT JOIN regions r ON ci.region_id = r.id
      LEFT JOIN publishers pub ON ci.publisher_id = pub.id
      LEFT JOIN developers dev ON ci.developer_id = dev.id
      WHERE ci.id = $1
    `;
    
    const result = await db.query(query, [id]);
    
    if (result.rows.length === 0) {
      return null;
    }
    
    return new CollectionItem(result.rows[0]);
  }

  static async findByPlatform(platformId) {
    const query = `
      SELECT ci.*, 
             p.name as platform_name,
             c.name as category_name,
             r.name as region_name
      FROM collection_items ci
      LEFT JOIN platforms p ON ci.platform_id = p.id
      LEFT JOIN categories c ON ci.category_id = c.id
      LEFT JOIN regions r ON ci.region_id = r.id
      WHERE ci.platform_id = $1
      ORDER BY ci.title
    `;
    
    const result = await db.query(query, [platformId]);
    return result.rows.map(row => new CollectionItem(row));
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
      INSERT INTO collection_items (
        id, title, platform_id, category_id, region_id, publisher_id, 
        developer_id, release_type, ownership_condition, acquisition_date, 
        estimated_value, notes
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `;
    
    const values = [
      this.id, this.title, this.platformId, this.categoryId, this.regionId,
      this.publisherId, this.developerId, this.releaseType, this.ownershipCondition,
      this.acquisitionDate, this.estimatedValue, this.notes
    ];
    
    const result = await db.query(query, values);
    Object.assign(this, result.rows[0]);
    return this;
  }

  async update() {
    const query = `
      UPDATE collection_items 
      SET title = $2, platform_id = $3, category_id = $4, region_id = $5,
          publisher_id = $6, developer_id = $7, release_type = $8, 
          ownership_condition = $9, acquisition_date = $10, estimated_value = $11,
          notes = $12, updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
    `;
    
    const values = [
      this.id, this.title, this.platformId, this.categoryId, this.regionId,
      this.publisherId, this.developerId, this.releaseType, this.ownershipCondition,
      this.acquisitionDate, this.estimatedValue, this.notes
    ];
    
    const result = await db.query(query, values);
    Object.assign(this, result.rows[0]);
    return this;
  }

  async delete() {
    const query = 'DELETE FROM collection_items WHERE id = $1 RETURNING *';
    const result = await db.query(query, [this.id]);
    return result.rows[0];
  }

  static async getStats() {
    const query = `
      SELECT 
        COUNT(*) as total_items,
        COUNT(CASE WHEN c.name = 'Games' THEN 1 END) as total_games,
        COUNT(CASE WHEN c.name = 'Systems' THEN 1 END) as total_systems,
        COUNT(DISTINCT ci.platform_id) as total_platforms,
        SUM(COALESCE(ci.estimated_value, 0)) as total_value,
        AVG(COALESCE(ci.estimated_value, 0)) FILTER (WHERE c.name = 'Games' AND ci.estimated_value > 0) as avg_game_value
      FROM collection_items ci
      LEFT JOIN categories c ON ci.category_id = c.id
    `;
    
    const result = await db.query(query);
    return result.rows[0];
  }

  static async getTimelineData() {
    const query = `
      SELECT 
        DATE_TRUNC('month', acquisition_date) as month,
        COUNT(*) as items_acquired,
        SUM(COALESCE(estimated_value, 0)) as month_value
      FROM collection_items
      WHERE acquisition_date IS NOT NULL
      GROUP BY DATE_TRUNC('month', acquisition_date)
      ORDER BY month
    `;
    
    const result = await db.query(query);
    return result.rows;
  }

  toJSON() {
    return {
      id: this.id,
      title: this.title,
      platform: {
        id: this.platformId,
        name: this.platformName
      },
      category: {
        id: this.categoryId,
        name: this.categoryName
      },
      region: {
        id: this.regionId,
        name: this.regionName
      },
      publisher: {
        id: this.publisherId,
        name: this.publisherName
      },
      developer: {
        id: this.developerId,
        name: this.developerName
      },
      releaseType: this.releaseType,
      ownershipCondition: this.ownershipCondition,
      acquisitionDate: this.acquisitionDate,
      estimatedValue: this.estimatedValue,
      notes: this.notes,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}

module.exports = CollectionItem;