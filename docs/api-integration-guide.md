# Guía de Integración APIs para Base de Datos de Precios

## Configuración Inicial

### Variables de Entorno
```bash
# .env
EBAY_APP_ID=your_ebay_app_id
EBAY_CERT_ID=your_ebay_cert_id
IGDB_CLIENT_ID=your_twitch_client_id
IGDB_CLIENT_SECRET=your_twitch_client_secret
PRICE_CHARTING_API_KEY=your_price_charting_key
```

### Dependencias NPM
```bash
npm install axios cheerio puppeteer rate-limiter-flexible node-cache
```

## 1. eBay Finding API Implementation

### Setup Inicial
```javascript
// src/services/EbayPriceService.js
const axios = require('axios');
const { RateLimiterMemory } = require('rate-limiter-flexible');

class EbayPriceService {
  constructor() {
    this.baseUrl = 'https://svcs.ebay.com/services/search/FindingService/v1';
    this.appId = process.env.EBAY_APP_ID;
    this.rateLimiter = new RateLimiterMemory({
      keyPrefix: 'ebay_api',
      points: 5000, // 5000 calls per day
      duration: 86400, // per day
    });
  }

  async searchCompletedListings(gameTitle, platform, region = 'ES') {
    await this.rateLimiter.consume('api_call');
    
    const params = {
      'OPERATION-NAME': 'findCompletedItems',
      'SERVICE-VERSION': '1.0.0',
      'SECURITY-APPNAME': this.appId,
      'RESPONSE-DATA-FORMAT': 'JSON',
      'REST-PAYLOAD': '',
      'keywords': `${gameTitle} ${platform} PAL España`,
      'categoryId': '139973', // Video Games category
      'itemFilter(0).name': 'ListingType',
      'itemFilter(0).value': 'Auction',
      'itemFilter(1).name': 'SoldItemsOnly',
      'itemFilter(1).value': 'true',
      'itemFilter(2).name': 'CountryCode',
      'itemFilter(2).value': region,
      'sortOrder': 'EndTimeSoonest',
      'paginationInput.entriesPerPage': '100'
    };

    try {
      const response = await axios.get(this.baseUrl, { params });
      return this.parseEbayResponse(response.data);
    } catch (error) {
      console.error('eBay API Error:', error.message);
      throw new Error(`eBay API failed: ${error.message}`);
    }
  }

  parseEbayResponse(data) {
    const items = data?.findCompletedItemsResponse?.[0]?.searchResult?.[0]?.item || [];
    
    return items.map(item => ({
      title: item.title[0],
      price: parseFloat(item.sellingStatus[0].currentPrice[0].__value__),
      currency: item.sellingStatus[0].currentPrice[0]['@currencyId'],
      endTime: item.listingInfo[0].endTime[0],
      condition: item.condition?.[0]?.conditionDisplayName?.[0] || 'Unknown',
      shipping: parseFloat(item.shippingInfo?.[0]?.shippingServiceCost?.[0].__value__ || 0),
      url: item.viewItemURL[0]
    }));
  }

  async calculateAveragePrice(gameTitle, platform) {
    const listings = await this.searchCompletedListings(gameTitle, platform);
    
    if (listings.length === 0) return null;

    // Filter by condition
    const cibItems = listings.filter(item => 
      item.condition.toLowerCase().includes('complete') ||
      item.condition.toLowerCase().includes('cib') ||
      item.title.toLowerCase().includes('completo')
    );

    const looseItems = listings.filter(item =>
      item.condition.toLowerCase().includes('loose') ||
      item.condition.toLowerCase().includes('suelto') ||
      item.title.toLowerCase().includes('cartucho')
    );

    return {
      cib: this.calculateStats(cibItems),
      loose: this.calculateStats(looseItems),
      all: this.calculateStats(listings)
    };
  }

  calculateStats(items) {
    if (items.length === 0) return null;

    const prices = items.map(item => item.price + item.shipping);
    const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
    const median = prices.sort((a, b) => a - b)[Math.floor(prices.length / 2)];

    return {
      average: parseFloat(avg.toFixed(2)),
      median: parseFloat(median.toFixed(2)),
      min: Math.min(...prices),
      max: Math.max(...prices),
      sampleSize: items.length,
      lastUpdated: new Date().toISOString()
    };
  }
}

module.exports = EbayPriceService;
```

## 2. IGDB Integration

### Authentication & Metadata
```javascript
// src/services/IgdbService.js
const axios = require('axios');
const NodeCache = require('node-cache');

class IgdbService {
  constructor() {
    this.baseUrl = 'https://api.igdb.com/v4';
    this.cache = new NodeCache({ stdTTL: 3600 }); // 1 hour cache
    this.accessToken = null;
  }

  async authenticate() {
    if (this.accessToken) return this.accessToken;

    try {
      const response = await axios.post('https://id.twitch.tv/oauth2/token', {
        client_id: process.env.IGDB_CLIENT_ID,
        client_secret: process.env.IGDB_CLIENT_SECRET,
        grant_type: 'client_credentials'
      });

      this.accessToken = response.data.access_token;
      return this.accessToken;
    } catch (error) {
      throw new Error(`IGDB authentication failed: ${error.message}`);
    }
  }

  async searchGame(title, platform) {
    const cacheKey = `igdb_${title}_${platform}`;
    let cached = this.cache.get(cacheKey);
    if (cached) return cached;

    await this.authenticate();

    const platformQuery = this.mapPlatformToIgdb(platform);
    const query = `
      fields name, slug, release_dates.date, release_dates.region, 
             genres.name, themes.name, game_modes.name,
             cover.url, screenshots.url, platforms.name;
      search "${title}";
      where platforms = (${platformQuery}) & release_dates.region = 8;
      limit 5;
    `;

    try {
      const response = await axios.post(`${this.baseUrl}/games`, query, {
        headers: {
          'Client-ID': process.env.IGDB_CLIENT_ID,
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'text/plain'
        }
      });

      const result = response.data[0] || null;
      this.cache.set(cacheKey, result);
      return result;
    } catch (error) {
      console.error('IGDB API Error:', error.message);
      return null;
    }
  }

  mapPlatformToIgdb(platform) {
    const mapping = {
      'Nintendo Switch': '130',
      'PlayStation 4': '48',
      'PlayStation 5': '167',
      'Xbox One': '49',
      'Xbox Series X': '169',
      'Nintendo 3DS': '37',
      'PlayStation 3': '9',
      'Nintendo Wii': '5',
      'GameCube': '21',
      'PlayStation 2': '8',
      'PlayStation': '7',
      'Nintendo 64': '4',
      'Game Boy Advance': '24'
    };
    return mapping[platform] || '130'; // Default to Switch
  }
}

module.exports = IgdbService;
```

## 3. Wallapop Scraping Service

### Implementation con Anti-Detection
```javascript
// src/services/WallapopScraper.js
const puppeteer = require('puppeteer');
const { RateLimiterMemory } = require('rate-limiter-flexible');

class WallapopScraper {
  constructor() {
    this.baseUrl = 'https://es.wallapop.com';
    this.rateLimiter = new RateLimiterMemory({
      keyPrefix: 'wallapop_scrape',
      points: 10, // 10 requests
      duration: 60, // per minute
    });
  }

  async searchGame(gameTitle, platform) {
    await this.rateLimiter.consume('scrape_request');

    const browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--single-process',
        '--disable-gpu'
      ]
    });

    try {
      const page = await browser.newPage();
      
      // Anti-detection measures
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      await page.setViewport({ width: 1366, height: 768 });
      
      // Set additional headers
      await page.setExtraHTTPHeaders({
        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
      });

      const searchQuery = encodeURIComponent(`${gameTitle} ${platform}`);
      const url = `${this.baseUrl}/app/search?keywords=${searchQuery}&category_ids=12800&order_by=newest`;
      
      await page.goto(url, { waitUntil: 'networkidle2' });
      
      // Wait for content to load
      await page.waitForSelector('.ItemCard', { timeout: 10000 }).catch(() => null);
      
      const items = await page.evaluate(() => {
        const cards = document.querySelectorAll('.ItemCard');
        return Array.from(cards).slice(0, 50).map(card => {
          const titleEl = card.querySelector('.ItemCard-title');
          const priceEl = card.querySelector('.ItemCard-price');
          const linkEl = card.querySelector('a');
          const imageEl = card.querySelector('img');
          
          return {
            title: titleEl?.textContent?.trim() || '',
            price: this.extractPrice(priceEl?.textContent?.trim() || ''),
            url: linkEl?.href || '',
            image: imageEl?.src || '',
            location: card.querySelector('.ItemCard-location')?.textContent?.trim() || ''
          };
        }).filter(item => item.title && item.price > 0);
      });

      return this.processWallapopResults(items, gameTitle, platform);
    } catch (error) {
      console.error('Wallapop scraping error:', error.message);
      return [];
    } finally {
      await browser.close();
    }
  }

  extractPrice(priceText) {
    const match = priceText.match(/(\d+(?:\.\d+)?)/);
    return match ? parseFloat(match[1]) : 0;
  }

  processWallapopResults(items, gameTitle, platform) {
    // Filter relevant items
    const relevantItems = items.filter(item => {
      const title = item.title.toLowerCase();
      const game = gameTitle.toLowerCase();
      const plat = platform.toLowerCase();
      
      return title.includes(game.split(' ')[0]) && 
             (title.includes(plat) || this.matchesPlatform(title, platform));
    });

    // Categorize by condition
    const categorized = {
      cib: relevantItems.filter(item => 
        item.title.toLowerCase().includes('completo') ||
        item.title.toLowerCase().includes('caja') ||
        item.title.toLowerCase().includes('manual')
      ),
      loose: relevantItems.filter(item =>
        item.title.toLowerCase().includes('cartucho') ||
        item.title.toLowerCase().includes('suelto') ||
        item.title.toLowerCase().includes('solo juego')
      )
    };

    return {
      cib: this.calculateWallapopStats(categorized.cib),
      loose: this.calculateWallapopStats(categorized.loose),
      all: this.calculateWallapopStats(relevantItems),
      rawData: relevantItems
    };
  }

  matchesPlatform(title, platform) {
    const platformKeywords = {
      'Nintendo Switch': ['switch', 'nintendo'],
      'PlayStation 4': ['ps4', 'playstation'],
      'PlayStation 5': ['ps5'],
      'Xbox One': ['xbox', 'one'],
      'GameCube': ['gamecube', 'gc']
    };

    const keywords = platformKeywords[platform] || [];
    return keywords.some(keyword => title.includes(keyword));
  }

  calculateWallapopStats(items) {
    if (!items || items.length === 0) return null;

    const prices = items.map(item => item.price);
    const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
    const sorted = prices.sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];

    return {
      average: parseFloat(avg.toFixed(2)),
      median: parseFloat(median.toFixed(2)),
      min: Math.min(...prices),
      max: Math.max(...prices),
      sampleSize: items.length,
      source: 'wallapop',
      lastUpdated: new Date().toISOString()
    };
  }
}

module.exports = WallapopScraper;
```

## 4. Price Aggregation Service

### Servicio Principal de Agregación
```javascript
// src/services/PriceAggregationService.js
const EbayPriceService = require('./EbayPriceService');
const WallapopScraper = require('./WallapopScraper');
const TodoConsolasScraper = require('./TodoConsolasScraper');
const IgdbService = require('./IgdbService');

class PriceAggregationService {
  constructor() {
    this.ebayService = new EbayPriceService();
    this.wallapopScraper = new WallapopScraper();
    this.todoconsolasScraper = new TodoConsolasScraper();
    this.igdbService = new IgdbService();
  }

  async aggregatePrices(gameTitle, platform, region = 'PAL ESP') {
    console.log(`Aggregating prices for: ${gameTitle} - ${platform}`);

    const results = await Promise.allSettled([
      this.ebayService.calculateAveragePrice(gameTitle, platform),
      this.wallapopScraper.searchGame(gameTitle, platform),
      this.todoconsolasScraper.searchGames(gameTitle, platform),
      this.igdbService.searchGame(gameTitle, platform)
    ]);

    const [ebayResult, wallapopResult, todoconsolasResult, igdbResult] = results.map(r => 
      r.status === 'fulfilled' ? r.value : null
    );

    return {
      game_id: this.generateGameId(gameTitle, platform, region),
      title: gameTitle,
      platform: platform,
      region: region,
      prices: this.mergePriceData(ebayResult, wallapopResult, todoconsolasResult),
      metadata: igdbResult,
      sources: this.getActiveSources(ebayResult, wallapopResult, todoconsolasResult),
      confidence: this.calculateConfidence(ebayResult, wallapopResult, todoconsolasResult),
      lastUpdated: new Date().toISOString()
    };
  }

  mergePriceData(ebayData, wallapopData, todoconsolasData) {
    const merged = {
      cib: this.mergeConditionData(ebayData?.cib, wallapopData?.cib, todoconsolasData?.cib),
      loose: this.mergeConditionData(ebayData?.loose, wallapopData?.loose, todoconsolasData?.loose),
      boxed: this.mergeConditionData(ebayData?.boxed, wallapopData?.boxed, todoconsolasData?.boxed)
    };

    return merged;
  }

  mergeConditionData(ebayCondition, wallapopCondition, todoconsolasCondition) {
    const validConditions = [ebayCondition, wallapopCondition, todoconsolasCondition].filter(Boolean);
    
    if (validConditions.length === 0) return null;
    if (validConditions.length === 1) return validConditions[0];

    // Weight average based on sample sizes from all sources
    let totalWeight = 0;
    let weightedSum = 0;
    const sourceData = {};
    const sources = [];

    if (ebayCondition?.sampleSize) {
      const weight = ebayCondition.sampleSize;
      totalWeight += weight;
      weightedSum += ebayCondition.average * weight;
      sourceData.ebayData = ebayCondition;
      sources.push('ebay');
    }

    if (wallapopCondition?.sampleSize) {
      const weight = wallapopCondition.sampleSize;
      totalWeight += weight;
      weightedSum += wallapopCondition.average * weight;
      sourceData.wallapopData = wallapopCondition;
      sources.push('wallapop');
    }

    if (todoconsolasCondition?.sampleSize) {
      const weight = todoconsolasCondition.sampleSize;
      totalWeight += weight;
      weightedSum += todoconsolasCondition.average * weight;
      sourceData.todoconsolasData = todoconsolasCondition;
      sources.push('todoconsolas');
    }

    if (totalWeight === 0) return null;

    const weightedAverage = weightedSum / totalWeight;

    return {
      current: parseFloat(weightedAverage.toFixed(2)),
      currency: 'EUR',
      sources: sources,
      sampleSize: totalWeight,
      ...sourceData,
      lastUpdated: new Date().toISOString()
    };
  }

  generateGameId(title, platform, region) {
    const clean = `${title}_${platform}_${region}`.toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
    return clean;
  }

  calculateConfidence(ebayData, wallapopData, todoconsolasData) {
    let confidence = 0;
    let factors = [];

    // Sample size factor
    const totalSamples = (ebayData?.all?.sampleSize || 0) + 
                        (wallapopData?.all?.sampleSize || 0) + 
                        (todoconsolasData?.all?.sampleSize || 0);
    if (totalSamples >= 25) {
      confidence += 45;
      factors.push('Very high sample size');
    } else if (totalSamples >= 15) {
      confidence += 35;
      factors.push('High sample size');
    } else if (totalSamples >= 8) {
      confidence += 20;
      factors.push('Moderate sample size');
    } else if (totalSamples >= 3) {
      confidence += 10;
      factors.push('Low sample size');
    }

    // Multi-source factor
    const activeSources = [ebayData, wallapopData, todoconsolasData].filter(Boolean);
    if (activeSources.length === 3) {
      confidence += 35;
      factors.push('Triple source validation');
    } else if (activeSources.length === 2) {
      confidence += 25;
      factors.push('Dual source validation');
    } else if (activeSources.length === 1) {
      confidence += 10;
      factors.push('Single source');
    }

    // Price consistency factor (with 3 sources)
    if (activeSources.length >= 2) {
      const prices = activeSources.map(source => source.all?.average || 0).filter(p => p > 0);
      if (prices.length >= 2) {
        const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;
        const variance = prices.reduce((sum, price) => sum + Math.pow(price - avgPrice, 2), 0) / prices.length;
        const coefficient = Math.sqrt(variance) / avgPrice;
        
        if (coefficient < 0.15) {
          confidence += 20;
          factors.push('Very consistent pricing');
        } else if (coefficient < 0.3) {
          confidence += 15;
          factors.push('Consistent pricing');
        } else if (coefficient < 0.5) {
          confidence += 8;
          factors.push('Moderate price variance');
        }
      }
    }

    // Specialized source bonus (TodoConsolas for retro games)
    if (todoconsolasData && this.isRetroGame(todoconsolasData)) {
      confidence += 10;
      factors.push('Specialized retro source');
    }

    return {
      score: Math.min(confidence, 100),
      factors: factors,
      level: this.getConfidenceLevel(confidence)
    };
  }

  isRetroGame(gameData) {
    // Simple heuristic to detect retro games
    const retroPlatforms = ['gamecube', 'playstation 2', 'nintendo 64', 'game boy'];
    return retroPlatforms.some(platform => 
      gameData.title?.toLowerCase().includes(platform)
    );
  }

  getConfidenceLevel(score) {
    if (score >= 80) return 'HIGH';
    if (score >= 60) return 'MEDIUM';
    if (score >= 40) return 'LOW';
    return 'VERY_LOW';
  }

  getActiveSources(ebayData, wallapopData, todoconsolasData) {
    const sources = [];
    if (ebayData) sources.push('ebay');
    if (wallapopData) sources.push('wallapop');
    if (todoconsolasData) sources.push('todoconsolas');
    return sources;
  }
}

module.exports = PriceAggregationService;
```

## 5. Integración en la Aplicación

### Controller Update
```javascript
// src/controllers/PriceController.js
const PriceAggregationService = require('../services/PriceAggregationService');

class PriceController {
  constructor() {
    this.priceService = new PriceAggregationService();
  }

  async updateGamePrice(req, res) {
    try {
      const { title, platform, region } = req.body;
      
      const priceData = await this.priceService.aggregatePrices(title, platform, region);
      
      // Save to database/JSON
      await this.savePriceData(priceData);
      
      res.json({
        success: true,
        data: priceData
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }

  async batchUpdatePrices(req, res) {
    try {
      const { games } = req.body; // Array of {title, platform, region}
      const results = [];
      
      for (const game of games) {
        try {
          const priceData = await this.priceService.aggregatePrices(
            game.title, 
            game.platform, 
            game.region
          );
          await this.savePriceData(priceData);
          results.push({ success: true, game, data: priceData });
        } catch (error) {
          results.push({ success: false, game, error: error.message });
        }
        
        // Rate limiting delay
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
      
      res.json({
        success: true,
        results: results
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  }

  async savePriceData(priceData) {
    // Implementation depends on storage choice (JSON/PostgreSQL)
    // For now, append to JSON file
    const fs = require('fs').promises;
    const path = require('path');
    
    const filePath = path.join(__dirname, '../../data/market_prices.json');
    
    let existingData = [];
    try {
      const fileContent = await fs.readFile(filePath, 'utf8');
      existingData = JSON.parse(fileContent);
    } catch (error) {
      // File doesn't exist or is invalid, start fresh
    }
    
    // Update or append
    const existingIndex = existingData.findIndex(item => item.game_id === priceData.game_id);
    if (existingIndex >= 0) {
      existingData[existingIndex] = priceData;
    } else {
      existingData.push(priceData);
    }
    
    await fs.writeFile(filePath, JSON.stringify(existingData, null, 2));
  }
}

module.exports = PriceController;
```

## 6. Uso y Testing

### Ejemplo de Uso
```javascript
// Actualizar precio individual
const priceService = new PriceAggregationService();
const result = await priceService.aggregatePrices('Super Mario Odyssey', 'Nintendo Switch');
console.log(result);

// Batch update desde collection existente
const collection = require('../../data/collection.json');
const uniqueGames = [...new Set(collection.map(item => ({
  title: item.name,
  platform: item.platform
})))];

for (const game of uniqueGames.slice(0, 5)) { // Test con 5 juegos
  const prices = await priceService.aggregatePrices(game.title, game.platform);
  console.log(`${game.title}: €${prices.prices.cib?.current || 'N/A'}`);
}
```

### Error Handling y Logging
```javascript
// src/utils/PriceLogger.js
const winston = require('winston');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/price-updates.log' }),
    new winston.transports.Console()
  ]
});

// Log successful price updates
logger.info('Price updated', { 
  gameId: priceData.game_id, 
  confidence: priceData.confidence.level,
  sources: priceData.sources 
});

// Log API failures
logger.error('API request failed', { 
  service: 'ebay', 
  game: gameTitle, 
  error: error.message 
});
```