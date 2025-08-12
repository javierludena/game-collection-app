# Plan de Migración de Datos - Sistema de Precios PAL España

## Fase 1: Preparación de Infrastructure

### 1.1 Estructura Base de Datos
```sql
-- Extensión de la tabla market_prices existente
CREATE TABLE IF NOT EXISTS market_prices_v2 (
  id SERIAL PRIMARY KEY,
  game_id VARCHAR(255) UNIQUE NOT NULL,
  title VARCHAR(500) NOT NULL,
  platform VARCHAR(100) NOT NULL,
  region VARCHAR(50) DEFAULT 'PAL ESP',
  
  -- Precios por condición
  price_cib DECIMAL(10,2),
  price_loose DECIMAL(10,2),
  price_boxed DECIMAL(10,2),
  price_new DECIMAL(10,2),
  
  -- Metadatos de confianza
  confidence_score INTEGER DEFAULT 0,
  confidence_level VARCHAR(20) DEFAULT 'LOW',
  sample_size_total INTEGER DEFAULT 0,
  sample_size_cib INTEGER DEFAULT 0,
  sample_size_loose INTEGER DEFAULT 0,
  
  -- Fuentes y tracking
  data_sources TEXT[], -- ['ebay', 'wallapop', 'milanuncios']
  last_updated TIMESTAMP DEFAULT NOW(),
  last_scraped TIMESTAMP DEFAULT NOW(),
  scraping_failures INTEGER DEFAULT 0,
  
  -- Metadata del juego
  release_date DATE,
  publisher VARCHAR(200),
  genre TEXT[],
  
  -- Precios históricos (JSON)
  price_history JSONB DEFAULT '{}',
  
  -- Flags de estado
  is_active BOOLEAN DEFAULT TRUE,
  needs_update BOOLEAN DEFAULT TRUE,
  
  CONSTRAINT valid_prices CHECK (
    price_cib >= 0 AND price_loose >= 0 AND 
    price_boxed >= 0 AND price_new >= 0
  ),
  
  CONSTRAINT valid_confidence CHECK (
    confidence_score >= 0 AND confidence_score <= 100
  )
);

-- Índices para optimización
CREATE INDEX idx_market_prices_v2_platform ON market_prices_v2(platform);
CREATE INDEX idx_market_prices_v2_region ON market_prices_v2(region);
CREATE INDEX idx_market_prices_v2_updated ON market_prices_v2(last_updated);
CREATE INDEX idx_market_prices_v2_title_search ON market_prices_v2 
  USING gin(to_tsvector('spanish', title));

-- Tabla de histórico detallado
CREATE TABLE price_history_detailed (
  id SERIAL PRIMARY KEY,
  game_id VARCHAR(255) REFERENCES market_prices_v2(game_id),
  price DECIMAL(10,2) NOT NULL,
  condition VARCHAR(50) NOT NULL,
  source VARCHAR(50) NOT NULL,
  listing_url TEXT,
  location VARCHAR(200),
  scraped_at TIMESTAMP DEFAULT NOW(),
  
  -- Metadata del listing
  listing_title TEXT,
  seller_info JSONB DEFAULT '{}',
  shipping_cost DECIMAL(10,2) DEFAULT 0,
  
  CONSTRAINT valid_condition CHECK (
    condition IN ('cib', 'loose', 'boxed', 'new', 'unknown')
  )
);

CREATE INDEX idx_price_history_game_id ON price_history_detailed(game_id);
CREATE INDEX idx_price_history_scraped ON price_history_detailed(scraped_at);
CREATE INDEX idx_price_history_source ON price_history_detailed(source);
```

### 1.2 Migración de Datos Actuales
```javascript
// src/scripts/migrate-existing-prices.js
const fs = require('fs').promises;
const { Pool } = require('pg');

class PriceMigration {
  constructor() {
    this.pool = new Pool({
      host: process.env.DB_HOST,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD
    });
  }

  async migrateFromJSON() {
    console.log('Starting migration from JSON to PostgreSQL...');
    
    // Leer datos existentes
    const marketPrices = JSON.parse(
      await fs.readFile('data/market_prices.json', 'utf8')
    );
    
    const collection = JSON.parse(
      await fs.readFile('data/collection.json', 'utf8')
    );

    // Migrar precios existentes
    for (const price of marketPrices) {
      await this.insertPriceRecord(price);
    }

    // Crear entradas para juegos de la colección sin precios
    const existingGames = new Set(marketPrices.map(p => 
      this.generateGameId(p.title, p.platform, p.region)
    ));

    for (const item of collection) {
      const gameId = this.generateGameId(item.name, item.platform, 'PAL ESP');
      
      if (!existingGames.has(gameId)) {
        await this.insertEmptyPriceRecord(item);
      }
    }

    console.log('Migration completed successfully');
  }

  async insertPriceRecord(priceData) {
    const gameId = this.generateGameId(
      priceData.title, 
      priceData.platform, 
      priceData.region || 'PAL ESP'
    );

    const query = `
      INSERT INTO market_prices_v2 (
        game_id, title, platform, region,
        price_cib, price_loose, price_boxed,
        confidence_score, sample_size_total,
        data_sources, last_updated, needs_update
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      ON CONFLICT (game_id) DO UPDATE SET
        title = EXCLUDED.title,
        price_cib = EXCLUDED.price_cib,
        price_loose = EXCLUDED.price_loose,
        price_boxed = EXCLUDED.price_boxed,
        last_updated = EXCLUDED.last_updated
    `;

    const values = [
      gameId,
      priceData.title,
      priceData.platform,
      priceData.region || 'PAL ESP',
      priceData.cib || null,
      priceData.loose || null,
      priceData.boxed || null,
      this.calculateLegacyConfidence(priceData),
      this.estimateSampleSize(priceData),
      ['legacy'],
      new Date(),
      true
    ];

    await this.pool.query(query, values);
  }

  async insertEmptyPriceRecord(collectionItem) {
    const gameId = this.generateGameId(
      collectionItem.name, 
      collectionItem.platform, 
      'PAL ESP'
    );

    const query = `
      INSERT INTO market_prices_v2 (
        game_id, title, platform, region, needs_update
      ) VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (game_id) DO NOTHING
    `;

    await this.pool.query(query, [
      gameId, 
      collectionItem.name, 
      collectionItem.platform, 
      'PAL ESP', 
      true
    ]);
  }

  generateGameId(title, platform, region) {
    return `${title}_${platform}_${region}`.toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
  }

  calculateLegacyConfidence(priceData) {
    let score = 20; // Base score for existing data
    
    if (priceData.cib && priceData.loose) score += 30;
    else if (priceData.cib || priceData.loose) score += 15;
    
    if (priceData.source && priceData.source.includes('multiple')) score += 20;
    
    return Math.min(score, 100);
  }

  estimateSampleSize(priceData) {
    // Estimate based on confidence or other factors
    if (priceData.confidence === 'high') return 15;
    if (priceData.confidence === 'medium') return 8;
    return 3;
  }
}

// Ejecutar migración
if (require.main === module) {
  const migration = new PriceMigration();
  migration.migrateFromJSON().catch(console.error);
}
```

## Fase 2: Implementación del Sistema de Actualización

### 2.1 Servicio de Actualización Inteligente
```javascript
// src/services/SmartPriceUpdater.js
const PriceAggregationService = require('./PriceAggregationService');
const { Pool } = require('pg');

class SmartPriceUpdater {
  constructor() {
    this.aggregationService = new PriceAggregationService();
    this.pool = new Pool();
    this.updateQueue = [];
    this.isProcessing = false;
  }

  async getGamesToUpdate(limit = 10, priority = 'high') {
    let query = `
      SELECT game_id, title, platform, region, 
             last_updated, scraping_failures,
             confidence_score, sample_size_total
      FROM market_prices_v2 
      WHERE is_active = true AND needs_update = true
    `;

    // Priorización inteligente
    if (priority === 'high') {
      query += ` AND (
        last_updated < NOW() - INTERVAL '7 days' OR
        confidence_score < 50 OR
        sample_size_total < 5 OR
        scraping_failures = 0
      )`;
    } else if (priority === 'medium') {
      query += ` AND (
        last_updated < NOW() - INTERVAL '30 days' OR
        confidence_score < 70
      )`;
    }

    query += ` ORDER BY 
      CASE 
        WHEN last_updated < NOW() - INTERVAL '30 days' THEN 1
        WHEN confidence_score < 40 THEN 2
        WHEN sample_size_total < 3 THEN 3
        ELSE 4
      END,
      scraping_failures ASC,
      last_updated ASC
      LIMIT $1
    `;

    const result = await this.pool.query(query, [limit]);
    return result.rows;
  }

  async updateGamePrice(gameRecord) {
    try {
      console.log(`Updating prices for: ${gameRecord.title} (${gameRecord.platform})`);
      
      const startTime = Date.now();
      
      // Obtener datos actualizados
      const priceData = await this.aggregationService.aggregatePrices(
        gameRecord.title,
        gameRecord.platform,
        gameRecord.region
      );

      const responseTime = Date.now() - startTime;
      
      // Actualizar registro principal
      await this.updatePriceRecord(gameRecord.game_id, priceData);
      
      // Guardar datos detallados
      await this.saveDetailedHistory(gameRecord.game_id, priceData);
      
      console.log(`✅ Updated ${gameRecord.title} in ${responseTime}ms`);
      
      return {
        success: true,
        gameId: gameRecord.game_id,
        confidence: priceData.confidence,
        responseTime
      };
      
    } catch (error) {
      console.error(`❌ Failed to update ${gameRecord.title}:`, error.message);
      
      // Incrementar contador de fallos
      await this.incrementFailureCount(gameRecord.game_id);
      
      return {
        success: false,
        gameId: gameRecord.game_id,
        error: error.message
      };
    }
  }

  async updatePriceRecord(gameId, priceData) {
    const query = `
      UPDATE market_prices_v2 SET
        price_cib = $2,
        price_loose = $3,
        price_boxed = $4,
        confidence_score = $5,
        confidence_level = $6,
        sample_size_total = $7,
        sample_size_cib = $8,
        sample_size_loose = $9,
        data_sources = $10,
        last_updated = NOW(),
        last_scraped = NOW(),
        scraping_failures = 0,
        needs_update = CASE 
          WHEN $5 >= 70 THEN false 
          ELSE true 
        END,
        price_history = COALESCE(price_history, '{}') || $11::jsonb
      WHERE game_id = $1
    `;

    const priceHistoryEntry = JSON.stringify({
      [new Date().toISOString().split('T')[0]]: {
        cib: priceData.prices?.cib?.current || null,
        loose: priceData.prices?.loose?.current || null,
        confidence: priceData.confidence?.score || 0
      }
    });

    const values = [
      gameId,
      priceData.prices?.cib?.current || null,
      priceData.prices?.loose?.current || null,
      priceData.prices?.boxed?.current || null,
      priceData.confidence?.score || 0,
      priceData.confidence?.level || 'LOW',
      this.getTotalSampleSize(priceData),
      priceData.prices?.cib?.sampleSize || 0,
      priceData.prices?.loose?.sampleSize || 0,
      priceData.sources || [],
      priceHistoryEntry
    ];

    await this.pool.query(query, values);
  }

  async saveDetailedHistory(gameId, priceData) {
    if (!priceData.rawData) return;

    const insertPromises = [];

    // Guardar datos detallados de cada fuente
    ['cib', 'loose', 'boxed'].forEach(condition => {
      if (priceData.prices?.[condition]?.rawData) {
        priceData.prices[condition].rawData.forEach(item => {
          const query = `
            INSERT INTO price_history_detailed (
              game_id, price, condition, source, 
              listing_url, location, listing_title,
              shipping_cost, scraped_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
          `;

          insertPromises.push(
            this.pool.query(query, [
              gameId,
              item.price || 0,
              condition,
              item.source || 'unknown',
              item.url || null,
              item.location || null,
              item.title || null,
              item.shipping || 0
            ])
          );
        });
      }
    });

    if (insertPromises.length > 0) {
      await Promise.all(insertPromises);
    }
  }

  async incrementFailureCount(gameId) {
    await this.pool.query(`
      UPDATE market_prices_v2 SET 
        scraping_failures = scraping_failures + 1,
        last_scraped = NOW(),
        needs_update = CASE 
          WHEN scraping_failures >= 5 THEN false 
          ELSE true 
        END
      WHERE game_id = $1
    `, [gameId]);
  }

  getTotalSampleSize(priceData) {
    let total = 0;
    if (priceData.prices?.cib?.sampleSize) total += priceData.prices.cib.sampleSize;
    if (priceData.prices?.loose?.sampleSize) total += priceData.prices.loose.sampleSize;
    if (priceData.prices?.boxed?.sampleSize) total += priceData.prices.boxed.sampleSize;
    return total;
  }

  async batchUpdate(batchSize = 5, priority = 'high') {
    if (this.isProcessing) {
      console.log('Update already in progress, skipping...');
      return;
    }

    this.isProcessing = true;
    const startTime = Date.now();
    
    try {
      const gamesToUpdate = await this.getGamesToUpdate(batchSize, priority);
      
      if (gamesToUpdate.length === 0) {
        console.log('No games need updating');
        return { updated: 0, total: 0 };
      }

      console.log(`Starting batch update of ${gamesToUpdate.length} games`);
      
      const results = [];
      
      for (const game of gamesToUpdate) {
        const result = await this.updateGamePrice(game);
        results.push(result);
        
        // Rate limiting - 2 seconds between updates
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      
      const successful = results.filter(r => r.success).length;
      const totalTime = Date.now() - startTime;
      
      console.log(`Batch completed: ${successful}/${gamesToUpdate.length} successful in ${totalTime}ms`);
      
      return {
        updated: successful,
        total: gamesToUpdate.length,
        results: results,
        totalTime
      };
      
    } finally {
      this.isProcessing = false;
    }
  }
}

module.exports = SmartPriceUpdater;
```

### 2.2 Scheduler Automatizado
```javascript
// src/scripts/price-scheduler.js
const cron = require('node-cron');
const SmartPriceUpdater = require('../services/SmartPriceUpdater');

class PriceScheduler {
  constructor() {
    this.updater = new SmartPriceUpdater();
  }

  start() {
    console.log('Starting price update scheduler...');

    // Alta prioridad: cada 2 horas durante el día
    cron.schedule('0 8-22/2 * * *', async () => {
      console.log('🔥 Running high priority updates...');
      await this.updater.batchUpdate(3, 'high');
    });

    // Prioridad media: cada 6 horas
    cron.schedule('0 0,6,12,18 * * *', async () => {
      console.log('⚡ Running medium priority updates...');
      await this.updater.batchUpdate(5, 'medium');
    });

    // Prioridad baja: una vez al día
    cron.schedule('0 2 * * *', async () => {
      console.log('🔄 Running low priority updates...');
      await this.updater.batchUpdate(10, 'low');
    });

    // Limpieza semanal
    cron.schedule('0 3 * * 0', async () => {
      console.log('🧹 Running weekly cleanup...');
      await this.cleanupOldData();
    });

    console.log('Scheduler started successfully');
  }

  async cleanupOldData() {
    try {
      // Limpiar datos detallados más antiguos de 90 días
      await this.updater.pool.query(`
        DELETE FROM price_history_detailed 
        WHERE scraped_at < NOW() - INTERVAL '90 days'
      `);

      // Reset flags de juegos fallidos hace más de 30 días
      await this.updater.pool.query(`
        UPDATE market_prices_v2 SET
          needs_update = true,
          scraping_failures = 0
        WHERE scraping_failures >= 5 
          AND last_scraped < NOW() - INTERVAL '30 days'
      `);

      console.log('✅ Cleanup completed');
    } catch (error) {
      console.error('❌ Cleanup failed:', error);
    }
  }
}

// Ejecutar si es el script principal
if (require.main === module) {
  const scheduler = new PriceScheduler();
  scheduler.start();
  
  // Mantener el proceso vivo
  process.on('SIGINT', () => {
    console.log('Shutting down scheduler...');
    process.exit(0);
  });
}

module.exports = PriceScheduler;
```

## Fase 3: API de Consulta Optimizada

### 3.1 Servicio de Consulta de Precios
```javascript
// src/services/PriceQueryService.js
class PriceQueryService {
  constructor() {
    this.pool = new Pool();
    this.cache = new NodeCache({ stdTTL: 3600 }); // 1 hora cache
  }

  async getGamePrice(gameId) {
    const cacheKey = `price_${gameId}`;
    let cached = this.cache.get(cacheKey);
    if (cached) return cached;

    const query = `
      SELECT mp.*, 
        CASE 
          WHEN mp.last_updated > NOW() - INTERVAL '7 days' THEN 'fresh'
          WHEN mp.last_updated > NOW() - INTERVAL '30 days' THEN 'recent'
          ELSE 'stale'
        END as data_freshness
      FROM market_prices_v2 mp
      WHERE mp.game_id = $1 AND mp.is_active = true
    `;

    const result = await this.pool.query(query, [gameId]);
    
    if (result.rows.length === 0) return null;

    const priceData = this.formatPriceResponse(result.rows[0]);
    this.cache.set(cacheKey, priceData);
    
    return priceData;
  }

  async searchGamesByTitle(title, platform = null, limit = 10) {
    let query = `
      SELECT game_id, title, platform, region,
        price_cib, price_loose, confidence_score, last_updated,
        ts_rank(to_tsvector('spanish', title), plainto_tsquery('spanish', $1)) as relevance
      FROM market_prices_v2
      WHERE to_tsvector('spanish', title) @@ plainto_tsquery('spanish', $1)
        AND is_active = true
    `;

    const params = [title];

    if (platform) {
      query += ` AND platform = $${params.length + 1}`;
      params.push(platform);
    }

    query += ` ORDER BY relevance DESC, confidence_score DESC LIMIT $${params.length + 1}`;
    params.push(limit);

    const result = await this.pool.query(query, params);
    return result.rows.map(row => this.formatPriceResponse(row));
  }

  async getMarketTrends(platform = null, days = 30) {
    let query = `
      SELECT 
        DATE(phd.scraped_at) as date,
        AVG(phd.price) as avg_price,
        COUNT(*) as listings_count,
        mp.platform
      FROM price_history_detailed phd
      JOIN market_prices_v2 mp ON phd.game_id = mp.game_id
      WHERE phd.scraped_at > NOW() - INTERVAL '${days} days'
    `;

    const params = [];

    if (platform) {
      query += ` AND mp.platform = $1`;
      params.push(platform);
    }

    query += ` GROUP BY DATE(phd.scraped_at), mp.platform
               ORDER BY date DESC`;

    const result = await this.pool.query(query, params);
    return result.rows;
  }

  async getPlatformStats(platform) {
    const query = `
      SELECT 
        platform,
        COUNT(*) as total_games,
        AVG(price_cib) as avg_cib_price,
        AVG(price_loose) as avg_loose_price,
        AVG(confidence_score) as avg_confidence,
        COUNT(*) FILTER (WHERE confidence_score >= 70) as high_confidence_games,
        MAX(last_updated) as last_update
      FROM market_prices_v2
      WHERE platform = $1 AND is_active = true
      GROUP BY platform
    `;

    const result = await this.pool.query(query, [platform]);
    return result.rows[0] || null;
  }

  async getRecentlyUpdated(limit = 20) {
    const query = `
      SELECT game_id, title, platform, price_cib, price_loose,
        confidence_score, confidence_level, last_updated
      FROM market_prices_v2
      WHERE is_active = true
      ORDER BY last_updated DESC
      LIMIT $1
    `;

    const result = await this.pool.query(query, [limit]);
    return result.rows.map(row => this.formatPriceResponse(row));
  }

  formatPriceResponse(row) {
    return {
      gameId: row.game_id,
      title: row.title,
      platform: row.platform,
      region: row.region,
      prices: {
        cib: row.price_cib ? {
          current: parseFloat(row.price_cib),
          currency: 'EUR'
        } : null,
        loose: row.price_loose ? {
          current: parseFloat(row.price_loose),
          currency: 'EUR'
        } : null,
        boxed: row.price_boxed ? {
          current: parseFloat(row.price_boxed),
          currency: 'EUR'
        } : null
      },
      confidence: {
        score: row.confidence_score,
        level: row.confidence_level
      },
      metadata: {
        lastUpdated: row.last_updated,
        dataFreshness: row.data_freshness,
        sources: row.data_sources || []
      }
    };
  }
}

module.exports = PriceQueryService;
```

## Fase 4: Monitorización y Alertas

### 4.1 Sistema de Alertas
```javascript
// src/services/AlertService.js
const nodemailer = require('nodemailer');

class AlertService {
  constructor() {
    this.transporter = nodemailer.createTransporter({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  }

  async checkPriceAnomalies() {
    const query = `
      WITH price_changes AS (
        SELECT 
          mp.game_id, mp.title, mp.platform,
          mp.price_cib as current_cib,
          LAG(mp.price_cib) OVER (
            PARTITION BY mp.game_id 
            ORDER BY mp.last_updated
          ) as previous_cib,
          mp.last_updated
        FROM market_prices_v2 mp
        WHERE mp.last_updated > NOW() - INTERVAL '1 day'
          AND mp.price_cib IS NOT NULL
      )
      SELECT *,
        ABS(current_cib - previous_cib) / previous_cib * 100 as change_percent
      FROM price_changes
      WHERE previous_cib IS NOT NULL
        AND ABS(current_cib - previous_cib) / previous_cib > 0.3
      ORDER BY change_percent DESC
    `;

    const result = await this.pool.query(query);
    
    if (result.rows.length > 0) {
      await this.sendAnomalyAlert(result.rows);
    }
  }

  async checkSystemHealth() {
    // Verificar tasa de éxito del scraping
    const healthQuery = `
      SELECT 
        COUNT(*) as total_games,
        COUNT(*) FILTER (WHERE last_updated > NOW() - INTERVAL '7 days') as recently_updated,
        COUNT(*) FILTER (WHERE scraping_failures >= 5) as failing_games,
        AVG(confidence_score) as avg_confidence
      FROM market_prices_v2 
      WHERE is_active = true
    `;

    const result = await this.pool.query(healthQuery);
    const health = result.rows[0];

    const updateRate = (health.recently_updated / health.total_games) * 100;
    const failureRate = (health.failing_games / health.total_games) * 100;

    if (updateRate < 50 || failureRate > 20 || health.avg_confidence < 40) {
      await this.sendHealthAlert({
        updateRate: updateRate.toFixed(1),
        failureRate: failureRate.toFixed(1),
        avgConfidence: health.avg_confidence.toFixed(1),
        totalGames: health.total_games
      });
    }
  }

  async sendAnomalyAlert(anomalies) {
    const html = `
      <h2>🚨 Price Anomalies Detected</h2>
      <p>The following games have significant price changes:</p>
      <table border="1">
        <tr>
          <th>Game</th>
          <th>Platform</th>
          <th>Previous</th>
          <th>Current</th>
          <th>Change</th>
        </tr>
        ${anomalies.map(a => `
          <tr>
            <td>${a.title}</td>
            <td>${a.platform}</td>
            <td>€${a.previous_cib}</td>
            <td>€${a.current_cib}</td>
            <td>${a.change_percent.toFixed(1)}%</td>
          </tr>
        `).join('')}
      </table>
    `;

    await this.transporter.sendMail({
      from: process.env.ALERT_FROM,
      to: process.env.ALERT_TO,
      subject: '🚨 Game Price Anomalies Detected',
      html
    });
  }
}
```

## Resumen de Cronograma

| Semana | Fase | Actividades |
|--------|------|-------------|
| 1-2 | Infrastructure | Migración DB, setup servicios base |
| 3-4 | Scraping | Implementar scrapers + API integrations |
| 5-6 | Automation | Scheduler + batch processing |
| 7-8 | Optimization | Caching, monitoring, alertas |

**Resultado esperado**: Sistema completamente automatizado que mantiene actualizados ~500-1000 juegos con datos frescos del mercado español, con confianza alta (70%+) para el 80% de los registros.