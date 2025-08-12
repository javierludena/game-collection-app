const EbayPriceService = require('./EbayPriceService');

class PriceEstimationService {
  constructor() {
    this.ebayService = new EbayPriceService();
    
    // Fallback price database for Spanish/European market
    this.fallbackPrices = {
      // Nintendo Switch games
      'nintendo switch': {
        'zelda breath of the wild': { cib: 45, loose: 35 },
        'super mario odyssey': { cib: 42, loose: 32 },
        'mario kart 8 deluxe': { cib: 48, loose: 38 },
        'super smash bros ultimate': { cib: 50, loose: 40 },
        'animal crossing new horizons': { cib: 40, loose: 30 },
        'pokemon sword': { cib: 45, loose: 35 },
        'pokemon shield': { cib: 45, loose: 35 },
        'splatoon 3': { cib: 50, loose: 40 },
        'xenoblade chronicles 3': { cib: 55, loose: 45 },
        'metroid dread': { cib: 48, loose: 38 }
      },
      
      // PlayStation games
      'playstation': {
        'final fantasy vii': { cib: 35, loose: 20 },
        'metal gear solid': { cib: 40, loose: 25 },
        'crash bandicoot': { cib: 25, loose: 15 },
        'tekken 3': { cib: 30, loose: 18 }
      },
      
      'playstation 2': {
        'grand theft auto san andreas': { cib: 15, loose: 8 },
        'final fantasy x': { cib: 20, loose: 12 },
        'shadow of the colossus': { cib: 25, loose: 15 },
        'god of war': { cib: 20, loose: 12 },
        'kingdom hearts': { cib: 30, loose: 18 }
      },
      
      // GameCube games
      'gamecube': {
        'super smash bros melee': { cib: 85, loose: 50 },
        'zelda wind waker': { cib: 55, loose: 35 },
        'metroid prime': { cib: 45, loose: 28 },
        'mario kart double dash': { cib: 60, loose: 40 },
        'animal crossing': { cib: 40, loose: 25 },
        'pikmin': { cib: 35, loose: 22 },
        'luigi mansion': { cib: 50, loose: 32 }
      },
      
      // Nintendo 64
      'nintendo 64': {
        'super mario 64': { cib: 80, loose: 25 },
        'zelda ocarina of time': { cib: 90, loose: 35 },
        'zelda majora mask': { cib: 120, loose: 45 },
        'super smash bros': { cib: 85, loose: 32 },
        'mario kart 64': { cib: 75, loose: 28 },
        'goldeneye 007': { cib: 65, loose: 22 }
      }
    };
  }

  async estimatePrice(gameTitle, platform, condition = 'CIB') {
    console.log(`\n🎯 === PRICE ESTIMATION (eBay API + Local Database) ===`);
    console.log(`📋 Game: ${gameTitle}`);
    console.log(`🎮 Platform: ${platform}`);
    console.log(`📦 Condition: ${condition}`);
    console.log(`⏰ Timestamp: ${new Date().toISOString()}`);
    
    try {
      console.log(`\n🛒 Trying eBay API first (legal, official)...`);
      
      // Try eBay API first
      const ebayResult = await this.ebayService.getGamePrice(gameTitle, platform, condition);
      
      if (ebayResult && ebayResult.success) {
        console.log(`✅ eBay API: Found price €${ebayResult.estimatedPrice} (${ebayResult.confidence}% confidence)`);
        console.log(`🎯 Using eBay as primary source - 100% legal`);
        console.log(`✅ === ESTIMATION SUCCESS ===\n`);
        
        return {
          success: true,
          estimatedPrice: ebayResult.estimatedPrice,
          sources: ['ebay'],
          confidence: ebayResult.confidence,
          condition: condition,
          sourceCount: 1,
          method: 'ebay_api',
          legal: true
        };
      }
      
      console.log(`⚠️  eBay API: No data found, falling back to local database...`);
      
      // Fallback to local price database
      console.log(`\n🔄 === FALLBACK TO LOCAL DATABASE ===`);
      const fallbackPrice = this.getFallbackPrice(gameTitle, platform, condition);
      
      if (fallbackPrice) {
        console.log(`💰 Fallback price found: €${fallbackPrice.price}`);
        console.log(`📊 Source: Local price database (Spanish/European market)`);
        console.log(`🎯 Confidence: ${fallbackPrice.confidence}%`);
        console.log(`✅ === FALLBACK SUCCESS ===\n`);
        
        return {
          success: true,
          estimatedPrice: fallbackPrice.price,
          sources: ['local_database'],
          confidence: fallbackPrice.confidence,
          condition: condition,
          sourceCount: 1,
          method: 'fallback',
          legal: true
        };
      }

      // No price data available
      console.log(`\n❌ === NO PRICE DATA AVAILABLE ===`);
      console.log('❌ No price estimation possible from any source');
      console.log('💡 Consider adding this game to the local database');
      console.log(`❌ === ESTIMATION FAILED ===\n`);
      
      return {
        success: false,
        estimatedPrice: null,
        sources: [],
        confidence: 0,
        condition: condition,
        sourceCount: 0,
        error: 'No price data available from eBay API or local database',
        legal: true
      };

    } catch (error) {
      console.log(`\n💥 === PRICE ESTIMATION ERROR ===`);
      console.error('❌ Price estimation failed:', error.message);
      console.log(`❌ === END ERROR ===\n`);
      
      return {
        success: false,
        estimatedPrice: null,
        sources: [],
        confidence: 0,
        condition: condition,
        sourceCount: 0,
        error: error.message,
        legal: true
      };
    }
  }

  getFallbackPrice(gameTitle, platform, condition) {
    const title = gameTitle.toLowerCase().trim();
    const platformKey = platform.toLowerCase().trim();
    
    // Check if we have prices for this platform
    if (!this.fallbackPrices[platformKey]) {
      return null;
    }
    
    const platformPrices = this.fallbackPrices[platformKey];
    
    // Try exact match first
    if (platformPrices[title]) {
      return this.calculateConditionPrice(platformPrices[title], condition);
    }
    
    // Try fuzzy matching for common variations
    for (const gameKey in platformPrices) {
      // Remove common words for better matching
      const normalizedKey = gameKey.replace(/\b(the|a|an|of|and|&)\b/g, '').replace(/\s+/g, ' ').trim();
      const normalizedTitle = title.replace(/\b(the|a|an|of|and|&)\b/g, '').replace(/\s+/g, ' ').trim();
      
      // Check if title contains key words
      if (normalizedTitle.includes(normalizedKey) || normalizedKey.includes(normalizedTitle)) {
        console.log(`🔍 Fuzzy match found: "${title}" → "${gameKey}"`);
        return this.calculateConditionPrice(platformPrices[gameKey], condition);
      }
    }
    
    return null;
  }

  calculateConditionPrice(priceData, condition) {
    const basePrice = priceData.cib || 25; // Default to 25€ if no CIB price
    let finalPrice;
    let confidence = 70; // Higher confidence for local database
    
    switch (condition.toLowerCase()) {
      case 'new':
      case 'sealed':
        finalPrice = Math.round(basePrice * 1.4);
        confidence = 75;
        break;
      case 'cib':
        finalPrice = basePrice;
        confidence = 80;
        break;
      case 'loose':
        finalPrice = priceData.loose || Math.round(basePrice * 0.6);
        confidence = 75;
        break;
      case 'loose+':
        finalPrice = Math.round((priceData.loose || basePrice * 0.6) * 1.1);
        confidence = 70;
        break;
      default:
        finalPrice = basePrice;
        confidence = 70;
    }
    
    return {
      price: finalPrice,
      confidence: confidence
    };
  }

  // Helper method to test a specific game price
  async testGamePrice(gameTitle, platform, condition = 'CIB') {
    console.log(`\n🧪 === TESTING PRICE ESTIMATION (eBay Only) ===`);
    const result = await this.estimatePrice(gameTitle, platform, condition);
    
    if (result.success) {
      console.log(`✅ Test successful!`);
      console.log(`💰 Price: €${result.estimatedPrice}`);
      console.log(`📊 Sources: ${result.sources.join(', ')}`);
      console.log(`🎯 Confidence: ${result.confidence}%`);
      console.log(`⚖️  Legal: ${result.legal ? 'YES' : 'NO'}`);
    } else {
      console.log(`❌ Test failed: ${result.error}`);
    }
    
    return result;
  }

  // Method to add new games to local database
  addGameToLocalDatabase(platform, gameTitle, cibPrice, loosePrice = null) {
    const platformKey = platform.toLowerCase().trim();
    const gameKey = gameTitle.toLowerCase().trim();
    
    if (!this.fallbackPrices[platformKey]) {
      this.fallbackPrices[platformKey] = {};
    }
    
    this.fallbackPrices[platformKey][gameKey] = {
      cib: cibPrice,
      loose: loosePrice || Math.round(cibPrice * 0.6)
    };
    
    console.log(`✅ Added ${gameTitle} (${platform}) to local database: CIB €${cibPrice}, Loose €${loosePrice || Math.round(cibPrice * 0.6)}`);
  }

  // Get all available platforms in local database
  getAvailablePlatforms() {
    return Object.keys(this.fallbackPrices);
  }

  // Get all games for a platform in local database
  getPlatformGames(platform) {
    const platformKey = platform.toLowerCase().trim();
    return this.fallbackPrices[platformKey] || {};
  }
}

module.exports = PriceEstimationService;