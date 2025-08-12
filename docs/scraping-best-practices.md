# Web Scraping Best Practices y Anti-Detection

## Principios Generales

### 1. Rate Limiting y Courtesy
```javascript
// Implementar delays variables entre requests
const randomDelay = () => Math.floor(Math.random() * 3000) + 1000; // 1-4 segundos
await new Promise(resolve => setTimeout(resolve, randomDelay()));

// Rate limiter por dominio
const rateLimiters = {
  wallapop: new RateLimiterMemory({ points: 10, duration: 60 }),
  ebay: new RateLimiterMemory({ points: 100, duration: 3600 }),
  milanuncios: new RateLimiterMemory({ points: 5, duration: 60 }),
  todoconsolas: new RateLimiterMemory({ points: 8, duration: 60 })
};
```

### 2. Headers Realistas
```javascript
const getRandomHeaders = () => {
  const userAgents = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:109.0) Gecko/20100101 Firefox/121.0'
  ];

  return {
    'User-Agent': userAgents[Math.floor(Math.random() * userAgents.length)],
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
    'Accept-Encoding': 'gzip, deflate, br',
    'DNT': '1',
    'Connection': 'keep-alive',
    'Upgrade-Insecure-Requests': '1',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'none',
    'Cache-Control': 'max-age=0'
  };
};
```

## Wallapop Scraping Strategy

### 1. Setup Puppeteer con Anti-Detection
```javascript
// src/scrapers/WallapopAdvancedScraper.js
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');

puppeteer.use(StealthPlugin());

class WallapopAdvancedScraper {
  async initBrowser() {
    this.browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--single-process',
        '--disable-gpu',
        '--disable-blink-features=AutomationControlled',
        '--disable-features=VizDisplayCompositor'
      ],
      ignoreDefaultArgs: ['--enable-automation'],
      ignoreHTTPSErrors: true
    });

    const page = await this.browser.newPage();
    
    // Set viewport to common resolution
    await page.setViewport({ 
      width: 1366, 
      height: 768,
      deviceScaleFactor: 1
    });

    // Remove webdriver property
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', {
        get: () => undefined,
      });
      
      // Mock languages and plugins
      Object.defineProperty(navigator, 'languages', {
        get: () => ['es-ES', 'es', 'en'],
      });
      
      Object.defineProperty(navigator, 'plugins', {
        get: () => [1, 2, 3, 4, 5],
      });
    });

    // Set realistic headers
    await page.setExtraHTTPHeaders(getRandomHeaders());

    return page;
  }

  async searchWithPagination(query, maxPages = 3) {
    const page = await this.initBrowser();
    const allResults = [];

    try {
      for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
        console.log(`Scraping Wallapop page ${pageNum} for: ${query}`);
        
        const url = `https://es.wallapop.com/app/search?keywords=${encodeURIComponent(query)}&category_ids=12800&page=${pageNum}`;
        
        await page.goto(url, { 
          waitUntil: 'networkidle2',
          timeout: 30000 
        });

        // Wait for items to load
        await page.waitForSelector('.ItemCard, .ItemCardList-item', { timeout: 10000 })
          .catch(() => console.log('No items found on page', pageNum));

        // Extract items
        const pageResults = await page.evaluate(() => {
          const selectors = ['.ItemCard', '.ItemCardList-item', '.item-card'];
          let items = [];
          
          for (const selector of selectors) {
            const elements = document.querySelectorAll(selector);
            if (elements.length > 0) {
              items = Array.from(elements);
              break;
            }
          }

          return items.map(card => {
            // Multiple selectors for title
            const titleSelectors = ['.ItemCard-title', '.item-title', '.title', 'h3', 'h4'];
            let title = '';
            for (const sel of titleSelectors) {
              const el = card.querySelector(sel);
              if (el && el.textContent.trim()) {
                title = el.textContent.trim();
                break;
              }
            }

            // Multiple selectors for price
            const priceSelectors = ['.ItemCard-price', '.item-price', '.price'];
            let priceText = '';
            for (const sel of priceSelectors) {
              const el = card.querySelector(sel);
              if (el && el.textContent.trim()) {
                priceText = el.textContent.trim();
                break;
              }
            }

            // Extract price number
            const priceMatch = priceText.match(/(\d+(?:[.,]\d+)?)/);
            const price = priceMatch ? parseFloat(priceMatch[1].replace(',', '.')) : 0;

            // Get link
            const linkEl = card.querySelector('a');
            const url = linkEl ? new URL(linkEl.href, window.location.href).href : '';

            // Get image
            const imgEl = card.querySelector('img');
            const image = imgEl ? imgEl.src : '';

            // Get location
            const locationSelectors = ['.ItemCard-location', '.item-location', '.location'];
            let location = '';
            for (const sel of locationSelectors) {
              const el = card.querySelector(sel);
              if (el && el.textContent.trim()) {
                location = el.textContent.trim();
                break;
              }
            }

            return {
              title,
              price,
              url,
              image,
              location,
              source: 'wallapop',
              scrapedAt: new Date().toISOString()
            };
          }).filter(item => item.title && item.price > 0);
        });

        allResults.push(...pageResults);
        console.log(`Found ${pageResults.length} items on page ${pageNum}`);

        // Random delay between pages
        if (pageNum < maxPages) {
          await new Promise(resolve => setTimeout(resolve, randomDelay()));
        }
      }

      return allResults;
    } catch (error) {
      console.error('Wallapop scraping error:', error);
      throw error;
    } finally {
      await this.browser.close();
    }
  }

  // Refined filtering for gaming items
  filterGameResults(results, gameTitle, platform) {
    const gameWords = gameTitle.toLowerCase().split(' ');
    const platformKeywords = this.getPlatformKeywords(platform);

    return results.filter(item => {
      const title = item.title.toLowerCase();
      
      // Must contain at least one game word
      const hasGameWord = gameWords.some(word => 
        word.length > 2 && title.includes(word)
      );
      
      // Must contain platform keyword or be gaming related
      const hasPlatform = platformKeywords.some(keyword => 
        title.includes(keyword.toLowerCase())
      );
      
      const isGamingRelated = [
        'juego', 'game', 'videojuego', 'consola', 
        'nintendo', 'playstation', 'xbox', 'pc'
      ].some(keyword => title.includes(keyword));
      
      // Filter out obvious non-games
      const isNotGame = [
        'camiseta', 'figura', 'peluche', 'poster', 
        'cartel', 'libro', 'revista', 'dvd', 'bluray'
      ].some(keyword => title.includes(keyword));
      
      return hasGameWord && (hasPlatform || isGamingRelated) && !isNotGame;
    });
  }

  getPlatformKeywords(platform) {
    const keywords = {
      'Nintendo Switch': ['switch', 'nintendo switch'],
      'PlayStation 4': ['ps4', 'playstation 4', 'play 4'],
      'PlayStation 5': ['ps5', 'playstation 5', 'play 5'],
      'Xbox One': ['xbox one', 'xbox'],
      'Xbox Series X': ['xbox series', 'series x'],
      'Nintendo 3DS': ['3ds', 'nintendo 3ds'],
      'PlayStation 3': ['ps3', 'playstation 3', 'play 3'],
      'Nintendo Wii': ['wii', 'nintendo wii'],
      'GameCube': ['gamecube', 'game cube', 'gc'],
      'PlayStation 2': ['ps2', 'playstation 2', 'play 2'],
      'PlayStation': ['psx', 'playstation 1', 'play 1'],
      'Nintendo 64': ['n64', 'nintendo 64'],
      'Game Boy Advance': ['gba', 'game boy advance', 'gameboy']
    };
    
    return keywords[platform] || [platform.toLowerCase()];
  }

  categorizeByCondition(items) {
    const cib = items.filter(item => {
      const title = item.title.toLowerCase();
      return title.includes('completo') || 
             title.includes('caja') || 
             title.includes('manual') ||
             title.includes('instrucciones') ||
             title.includes('cib');
    });

    const loose = items.filter(item => {
      const title = item.title.toLowerCase();
      return title.includes('cartucho') ||
             title.includes('suelto') ||
             title.includes('solo juego') ||
             title.includes('sin caja') ||
             title.includes('loose');
    });

    // Items not specifically categorized as loose or CIB
    const unspecified = items.filter(item => 
      !cib.includes(item) && !loose.includes(item)
    );

    return { cib, loose, unspecified, all: items };
  }
}
```

## TodoConsolas Scraping

### 1. TodoConsolas Scraper - Tienda Especializada
```javascript
// src/scrapers/TodoConsolasScraper.js
const axios = require('axios');
const cheerio = require('cheerio');

class TodoConsolasScraper {
  constructor() {
    this.baseUrl = 'https://www.todoconsolas.com';
    this.session = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'es-ES,es;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Cache-Control': 'max-age=0'
      }
    });
  }

  async searchGames(query, platform = null, condition = 'all') {
    try {
      const searchUrl = `${this.baseUrl}/vende?search=${encodeURIComponent(query)}`;
      
      console.log(`Scraping TodoConsolas: ${searchUrl}`);
      
      const response = await this.session.get(searchUrl);
      const $ = cheerio.load(response.data);
      
      const items = [];
      
      // TodoConsolas usa estructura de productos específica
      $('.product-item, .game-item, .listing-item').each((index, element) => {
        const $item = $(element);
        
        const title = $item.find('.product-title, .game-title, h3, h4').text().trim();
        const priceText = $item.find('.price, .product-price, .precio').text().trim();
        const platformText = $item.find('.platform, .console, .sistema').text().trim();
        const conditionText = $item.find('.condition, .estado, .quality').text().trim();
        const url = $item.find('a').attr('href');
        const image = $item.find('img').attr('src');
        
        // Extraer precio en euros
        const priceMatch = priceText.match(/(\d+(?:[.,]\d+)?)\s*€?/);
        const price = priceMatch ? parseFloat(priceMatch[1].replace(',', '.')) : 0;
        
        // Detectar condición del producto
        const detectedCondition = this.detectCondition(title, conditionText);
        
        // Filtrar por plataforma si se especifica
        const detectedPlatform = this.detectPlatform(title, platformText);
        if (platform && !this.matchesPlatform(detectedPlatform, platform)) {
          return; // Skip this item
        }
        
        if (title && price > 0) {
          items.push({
            title: title,
            price: price,
            platform: detectedPlatform,
            condition: detectedCondition,
            url: url ? (url.startsWith('http') ? url : `${this.baseUrl}${url}`) : '',
            image: image ? (image.startsWith('http') ? image : `${this.baseUrl}${image}`) : '',
            source: 'todoconsolas',
            scrapedAt: new Date().toISOString()
          });
        }
      });
      
      return items;
    } catch (error) {
      console.error('TodoConsolas scraping error:', error.message);
      return [];
    }
  }

  async getGameDetails(gameUrl) {
    try {
      const response = await this.session.get(gameUrl);
      const $ = cheerio.load(response.data);
      
      return {
        title: $('.product-title, .game-title, h1').first().text().trim(),
        price: this.extractPrice($('.price, .product-price').first().text()),
        condition: $('.condition, .estado').text().trim(),
        platform: $('.platform, .console').text().trim(),
        description: $('.description, .producto-descripcion').text().trim(),
        images: $('.product-images img').map((i, el) => $(el).attr('src')).get(),
        seller: $('.seller-info, .vendedor').text().trim(),
        location: $('.location, .ubicacion').text().trim(),
        availability: $('.stock, .disponibilidad').text().trim()
      };
    } catch (error) {
      console.error('Error fetching game details:', error.message);
      return null;
    }
  }

  detectCondition(title, conditionText) {
    const fullText = `${title} ${conditionText}`.toLowerCase();
    
    if (fullText.includes('completo') || fullText.includes('cib') || 
        fullText.includes('caja') && fullText.includes('manual')) {
      return 'cib';
    } else if (fullText.includes('precintado') || fullText.includes('nuevo') ||
               fullText.includes('sellado')) {
      return 'new';
    } else if (fullText.includes('suelto') || fullText.includes('cartucho') ||
               fullText.includes('sin caja')) {
      return 'loose';
    } else if (fullText.includes('caja') || fullText.includes('boxed')) {
      return 'boxed';
    }
    
    return 'unknown';
  }

  detectPlatform(title, platformText) {
    const fullText = `${title} ${platformText}`.toLowerCase();
    
    const platformMappings = {
      'nintendo switch': ['switch', 'nintendo switch'],
      'playstation 4': ['ps4', 'playstation 4', 'play 4'],
      'playstation 5': ['ps5', 'playstation 5', 'play 5'],
      'xbox one': ['xbox one', 'xbox'],
      'xbox series x': ['xbox series', 'series x'],
      'nintendo 3ds': ['3ds', 'nintendo 3ds'],
      'gamecube': ['gamecube', 'game cube', 'gc'],
      'playstation 2': ['ps2', 'playstation 2', 'play 2'],
      'playstation': ['psx', 'playstation 1', 'play 1'],
      'nintendo 64': ['n64', 'nintendo 64'],
      'game boy advance': ['gba', 'game boy advance']
    };
    
    for (const [platform, keywords] of Object.entries(platformMappings)) {
      if (keywords.some(keyword => fullText.includes(keyword))) {
        return platform;
      }
    }
    
    return 'unknown';
  }

  matchesPlatform(detected, target) {
    return detected.toLowerCase() === target.toLowerCase() ||
           detected.toLowerCase().includes(target.toLowerCase()) ||
           target.toLowerCase().includes(detected.toLowerCase());
  }

  extractPrice(priceText) {
    if (!priceText) return 0;
    const match = priceText.match(/(\d+(?:[.,]\d+)?)/);
    return match ? parseFloat(match[1].replace(',', '.')) : 0;
  }

  async searchWithPagination(query, maxPages = 3) {
    const allResults = [];
    
    for (let page = 1; page <= maxPages; page++) {
      try {
        const url = `${this.baseUrl}/vende?search=${encodeURIComponent(query)}&page=${page}`;
        const response = await this.session.get(url);
        const $ = cheerio.load(response.data);
        
        const pageItems = await this.parseProductsFromPage($);
        
        if (pageItems.length === 0) {
          console.log(`No more items on page ${page}, stopping`);
          break;
        }
        
        allResults.push(...pageItems);
        console.log(`TodoConsolas page ${page}: ${pageItems.length} items`);
        
        // Rate limiting delay
        await new Promise(resolve => setTimeout(resolve, 2000));
        
      } catch (error) {
        console.error(`Error scraping page ${page}:`, error.message);
        break;
      }
    }
    
    return allResults;
  }

  async parseProductsFromPage($) {
    const items = [];
    
    $('.product-item, .game-listing, .item').each((index, element) => {
      const $item = $(element);
      
      const title = $item.find('.title, .product-title, h3').text().trim();
      const priceText = $item.find('.price, .precio').text().trim();
      const price = this.extractPrice(priceText);
      
      if (title && price > 0) {
        items.push({
          title,
          price,
          condition: this.detectCondition(title, ''),
          platform: this.detectPlatform(title, ''),
          url: $item.find('a').attr('href'),
          source: 'todoconsolas',
          scrapedAt: new Date().toISOString()
        });
      }
    });
    
    return items;
  }

  // Filtros específicos para TodoConsolas
  filterRetroGames(items) {
    return items.filter(item => {
      const title = item.title.toLowerCase();
      const retroKeywords = [
        'nintendo', 'playstation', 'gamecube', 'dreamcast',
        'saturn', 'mega drive', 'game boy', 'psp'
      ];
      
      return retroKeywords.some(keyword => title.includes(keyword));
    });
  }

  categorizeByPrice(items) {
    return {
      budget: items.filter(item => item.price <= 20),
      mid: items.filter(item => item.price > 20 && item.price <= 50),
      premium: items.filter(item => item.price > 50)
    };
  }
}

module.exports = TodoConsolasScraper;
```

## Milanuncios Scraping

### 1. HTTP Client con Axios
```javascript
// src/scrapers/MilanunciosScraper.js
const axios = require('axios');
const cheerio = require('cheerio');
const { HttpsProxyAgent } = require('https-proxy-agent');

class MilanunciosScraper {
  constructor() {
    this.baseUrl = 'https://www.milanuncios.com';
    this.session = axios.create({
      timeout: 15000,
      headers: getRandomHeaders()
    });
  }

  async searchGames(query, location = 'madrid') {
    try {
      const searchUrl = `${this.baseUrl}/consolas-juegos/${location}/${encodeURIComponent(query)}.htm`;
      
      console.log(`Scraping Milanuncios: ${searchUrl}`);
      
      const response = await this.session.get(searchUrl);
      const $ = cheerio.load(response.data);
      
      const items = [];
      
      $('.aditem, .ma-AdCard').each((index, element) => {
        const $item = $(element);
        
        const title = $item.find('.aditem-detail-title, .ma-AdCard-title').text().trim();
        const priceText = $item.find('.aditem-price, .ma-AdCard-price').text().trim();
        const location = $item.find('.aditem-location, .ma-AdCard-location').text().trim();
        const url = $item.find('a').attr('href');
        const image = $item.find('img').attr('src');
        
        // Extract price
        const priceMatch = priceText.match(/(\d+(?:[.,]\d+)?)/);
        const price = priceMatch ? parseFloat(priceMatch[1].replace(',', '.')) : 0;
        
        if (title && price > 0) {
          items.push({
            title,
            price,
            location,
            url: url ? `${this.baseUrl}${url}` : '',
            image: image || '',
            source: 'milanuncios',
            scrapedAt: new Date().toISOString()
          });
        }
      });
      
      return items;
    } catch (error) {
      console.error('Milanuncios scraping error:', error.message);
      return [];
    }
  }
}
```

## Proxy Rotation System

### 1. Proxy Manager
```javascript
// src/utils/ProxyManager.js
const axios = require('axios');
const { HttpsProxyAgent } = require('https-proxy-agent');

class ProxyManager {
  constructor() {
    this.proxies = [];
    this.currentIndex = 0;
    this.failedProxies = new Set();
  }

  async loadProxies() {
    // Free proxy sources
    const proxyListUrls = [
      'https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/http.txt',
      'https://raw.githubusercontent.com/clarketm/proxy-list/master/proxy-list-raw.txt'
    ];

    for (const url of proxyListUrls) {
      try {
        const response = await axios.get(url);
        const proxies = response.data.split('\n')
          .filter(line => line.trim())
          .map(line => line.trim());
        
        this.proxies.push(...proxies);
      } catch (error) {
        console.error(`Failed to load proxies from ${url}:`, error.message);
      }
    }

    console.log(`Loaded ${this.proxies.length} proxies`);
    return this.proxies.length > 0;
  }

  getNextProxy() {
    if (this.proxies.length === 0) return null;
    
    let attempts = 0;
    while (attempts < this.proxies.length) {
      const proxy = this.proxies[this.currentIndex];
      this.currentIndex = (this.currentIndex + 1) % this.proxies.length;
      
      if (!this.failedProxies.has(proxy)) {
        return proxy;
      }
      
      attempts++;
    }
    
    return null; // All proxies failed
  }

  markProxyFailed(proxy) {
    this.failedProxies.add(proxy);
  }

  async testProxy(proxy) {
    try {
      const agent = new HttpsProxyAgent(`http://${proxy}`);
      const response = await axios.get('http://httpbin.org/ip', {
        httpsAgent: agent,
        timeout: 5000
      });
      
      return response.status === 200;
    } catch (error) {
      return false;
    }
  }

  async getWorkingProxy() {
    const proxy = this.getNextProxy();
    if (!proxy) return null;

    const isWorking = await this.testProxy(proxy);
    if (isWorking) {
      return proxy;
    } else {
      this.markProxyFailed(proxy);
      return this.getWorkingProxy(); // Recursive retry
    }
  }
}
```

## Error Handling y Resilience

### 1. Retry Logic con Exponential Backoff
```javascript
// src/utils/RetryManager.js
class RetryManager {
  static async withRetry(operation, maxRetries = 3, baseDelay = 1000) {
    let lastError;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        
        if (attempt === maxRetries) {
          throw error;
        }
        
        // Exponential backoff with jitter
        const delay = baseDelay * Math.pow(2, attempt - 1) + Math.random() * 1000;
        console.log(`Attempt ${attempt} failed, retrying in ${Math.round(delay)}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
    
    throw lastError;
  }

  static async withCircuitBreaker(operation, failureThreshold = 5, timeout = 60000) {
    if (!this.circuitState) {
      this.circuitState = {
        failures: 0,
        lastFailure: null,
        state: 'CLOSED' // CLOSED, OPEN, HALF_OPEN
      };
    }

    const state = this.circuitState;

    // If circuit is open, check if we should try again
    if (state.state === 'OPEN') {
      if (Date.now() - state.lastFailure > timeout) {
        state.state = 'HALF_OPEN';
      } else {
        throw new Error('Circuit breaker is OPEN');
      }
    }

    try {
      const result = await operation();
      
      // Reset on success
      if (state.state === 'HALF_OPEN') {
        state.state = 'CLOSED';
        state.failures = 0;
      }
      
      return result;
    } catch (error) {
      state.failures++;
      state.lastFailure = Date.now();
      
      if (state.failures >= failureThreshold) {
        state.state = 'OPEN';
      }
      
      throw error;
    }
  }
}
```

### 2. Data Validation y Cleaning
```javascript
// src/utils/DataValidator.js
class DataValidator {
  static validatePriceData(item) {
    const errors = [];
    
    // Title validation
    if (!item.title || item.title.length < 3) {
      errors.push('Title too short or missing');
    }
    
    // Price validation
    if (!item.price || item.price < 0.50 || item.price > 1000) {
      errors.push('Price out of reasonable range');
    }
    
    // URL validation
    if (item.url && !this.isValidUrl(item.url)) {
      errors.push('Invalid URL format');
    }
    
    return {
      isValid: errors.length === 0,
      errors,
      cleanedItem: this.cleanItem(item)
    };
  }

  static cleanItem(item) {
    return {
      title: this.cleanTitle(item.title),
      price: Math.round(item.price * 100) / 100, // Round to 2 decimals
      location: this.cleanLocation(item.location),
      url: item.url,
      image: item.image,
      source: item.source,
      scrapedAt: item.scrapedAt
    };
  }

  static cleanTitle(title) {
    return title
      .replace(/\s+/g, ' ') // Multiple spaces to single
      .replace(/[^\w\s\-\.,:()]/g, '') // Remove special chars
      .trim();
  }

  static cleanLocation(location) {
    if (!location) return '';
    return location
      .replace(/^\(|\)$/g, '') // Remove parentheses
      .trim();
  }

  static isValidUrl(string) {
    try {
      new URL(string);
      return true;
    } catch (_) {
      return false;
    }
  }

  static detectOutliers(prices, threshold = 2) {
    if (prices.length < 3) return prices; // Not enough data
    
    const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
    const variance = prices.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / prices.length;
    const stdDev = Math.sqrt(variance);
    
    return prices.filter(price => 
      Math.abs(price - mean) <= threshold * stdDev
    );
  }
}
```

## Monitoring y Logging

### 1. Scraping Metrics
```javascript
// src/utils/ScrapingMetrics.js
const winston = require('winston');

class ScrapingMetrics {
  constructor() {
    this.logger = winston.createLogger({
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      ),
      transports: [
        new winston.transports.File({ filename: 'logs/scraping.log' }),
        new winston.transports.Console()
      ]
    });

    this.metrics = {
      requests: 0,
      successes: 0,
      failures: 0,
      itemsScraped: 0,
      averageResponseTime: 0,
      bySource: {}
    };
  }

  recordRequest(source, success, responseTime, itemCount = 0) {
    this.metrics.requests++;
    
    if (success) {
      this.metrics.successes++;
      this.metrics.itemsScraped += itemCount;
    } else {
      this.metrics.failures++;
    }

    // Update average response time
    this.metrics.averageResponseTime = 
      (this.metrics.averageResponseTime * (this.metrics.requests - 1) + responseTime) / this.metrics.requests;

    // Source-specific metrics
    if (!this.metrics.bySource[source]) {
      this.metrics.bySource[source] = {
        requests: 0,
        successes: 0,
        failures: 0,
        items: 0
      };
    }

    this.metrics.bySource[source].requests++;
    if (success) {
      this.metrics.bySource[source].successes++;
      this.metrics.bySource[source].items += itemCount;
    } else {
      this.metrics.bySource[source].failures++;
    }

    this.logger.info('Scraping request completed', {
      source,
      success,
      responseTime,
      itemCount,
      totalMetrics: this.metrics
    });
  }

  getSuccessRate() {
    return this.metrics.requests > 0 
      ? (this.metrics.successes / this.metrics.requests) * 100 
      : 0;
  }

  getReport() {
    return {
      ...this.metrics,
      successRate: this.getSuccessRate(),
      generatedAt: new Date().toISOString()
    };
  }
}

module.exports = ScrapingMetrics;
```

## Configuración Docker para Scraping

### 1. Dockerfile optimizado
```dockerfile
FROM node:18-slim

# Install dependencies for Puppeteer
RUN apt-get update \
    && apt-get install -y wget gnupg \
    && wget -q -O - https://dl-ssl.google.com/linux/linux_signing_key.pub | apt-key add - \
    && sh -c 'echo "deb [arch=amd64] http://dl.google.com/linux/chrome/deb/ stable main" >> /etc/apt/sources.list.d/google.list' \
    && apt-get update \
    && apt-get install -y google-chrome-stable fonts-ipafont-gothic fonts-wqy-zenhei fonts-thai-tlwg fonts-kacst fonts-freefont-ttf libxss1 \
      --no-install-recommends \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

# Run as non-root user
RUN groupadd -r pptruser && useradd -r -g pptruser -G audio,video pptruser \
    && mkdir -p /home/pptruser/Downloads \
    && chown -R pptruser:pptruser /home/pptruser \
    && chown -R pptruser:pptruser /app

USER pptruser

CMD ["node", "src/scripts/price-updater.js"]
```

### 2. docker-compose para scraping
```yaml
version: '3.8'
services:
  price-scraper:
    build: .
    environment:
      - NODE_ENV=production
      - EBAY_APP_ID=${EBAY_APP_ID}
      - IGDB_CLIENT_ID=${IGDB_CLIENT_ID}
      - IGDB_CLIENT_SECRET=${IGDB_CLIENT_SECRET}
    volumes:
      - ./data:/app/data
      - ./logs:/app/logs
    restart: unless-stopped
    deploy:
      resources:
        limits:
          memory: 1G
        reservations:
          memory: 512M
```

Este sistema completo de scraping te permitirá obtener datos de precios de múltiples fuentes españolas de forma robusta y escalable.