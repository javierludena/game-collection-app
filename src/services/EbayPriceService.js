const axios = require('axios');

class EbayPriceService {
  constructor() {
    this.appId = process.env.EBAY_APP_ID || null;
    this.baseUrl = 'https://svcs.ebay.com/services/search/FindingService/v1';
    this.rateLimits = {
      requests: 0,
      lastReset: Date.now(),
      maxPerMinute: 10 // Conservative rate limit
    };
  }

  checkRateLimit() {
    const now = Date.now();
    
    // Reset counter every minute
    if (now - this.rateLimits.lastReset > 60000) {
      this.rateLimits.requests = 0;
      this.rateLimits.lastReset = now;
    }
    
    if (this.rateLimits.requests >= this.rateLimits.maxPerMinute) {
      const waitTime = 60000 - (now - this.rateLimits.lastReset);
      throw new Error(`eBay API rate limit exceeded. Try again in ${Math.ceil(waitTime / 1000)} seconds.`);
    }
    
    this.rateLimits.requests++;
    return true;
  }

  getPlatformKeywords(platform) {
    const platformMap = {
      // Nintendo
      'nintendo switch': ['Nintendo Switch', 'Switch'],
      'nintendo switch 2': ['Nintendo Switch 2', 'Switch 2'],
      'gamecube': ['GameCube', 'Game Cube', 'GC'],
      'gc': ['GameCube', 'Game Cube', 'GC'],
      'gc sp': ['GameCube', 'Game Cube', 'GC'],
      'nintendo 64': ['Nintendo 64', 'N64'],
      'n64': ['Nintendo 64', 'N64'],
      'nintendo ds': ['Nintendo DS', 'NDS', 'DS'],
      'nintendo 3ds': ['Nintendo 3DS', '3DS'],
      
      // Sony PlayStation
      'playstation': ['PlayStation', 'PSX', 'PS1'],
      'psx': ['PlayStation', 'PSX', 'PS1'],
      'psx sp': ['PlayStation', 'PSX', 'PS1'],
      'playstation 2': ['PlayStation 2', 'PS2'],
      'ps2': ['PlayStation 2', 'PS2'],
      'ps2 sp': ['PlayStation 2', 'PS2'],
      'playstation 3': ['PlayStation 3', 'PS3'],
      'ps3': ['PlayStation 3', 'PS3'],
      'playstation 4': ['PlayStation 4', 'PS4'],
      'ps4': ['PlayStation 4', 'PS4'],
      'playstation 5': ['PlayStation 5', 'PS5'],
      'ps5': ['PlayStation 5', 'PS5'],
      
      // Microsoft Xbox
      'xbox': ['Xbox', 'Xbox Original'],
      'xbox 360': ['Xbox 360', '360'],
      'xbox one': ['Xbox One'],
      'xbox series': ['Xbox Series', 'Series X', 'Series S']
    };
    
    const key = platform.toLowerCase().trim();
    return platformMap[key] || [platform];
  }

  getEbayCategory(platform) {
    const categoryMap = {
      // Nintendo categories
      'nintendo switch': 139973,
      'nintendo switch 2': 139973,
      'gamecube': 139975,
      'gc': 139975,
      'gc sp': 139975,
      'nintendo 64': 139974,
      'n64': 139974,
      'nintendo ds': 139976,
      'nintendo 3ds': 139976,
      
      // PlayStation categories
      'playstation': 139971,
      'psx': 139971,
      'psx sp': 139971,
      'playstation 2': 139971,
      'ps2': 139971,
      'ps2 sp': 139971,
      'playstation 3': 139971,
      'ps3': 139971,
      'playstation 4': 139973,
      'ps4': 139973,
      'playstation 5': 139973,
      'ps5': 139973,
      
      // Xbox categories
      'xbox': 139976,
      'xbox 360': 139976,
      'xbox one': 139976,
      'xbox series': 139976
    };
    
    const key = platform.toLowerCase().trim();
    return categoryMap[key] || 1249; // Default to Video Games category
  }

  async searchEbayPrices(gameTitle, platform, condition = 'CIB') {
    try {
      if (!this.appId) {
        console.log('⚠️  eBay API disabled: EBAY_APP_ID not found in environment');
        return null;
      }

      this.checkRateLimit();

      const platformKeywords = this.getPlatformKeywords(platform);
      const category = this.getEbayCategory(platform);
      
      // Build search query
      const keywords = `${gameTitle} ${platformKeywords[0]}`;
      
      const params = {
        'OPERATION-NAME': 'findItemsByKeywords',
        'SERVICE-VERSION': '1.0.0',
        'SECURITY-APPNAME': this.appId,
        'GLOBAL-ID': 'EBAY-ES', // Spanish eBay site
        'RESPONSE-DATA-FORMAT': 'JSON',
        'REST-PAYLOAD': '',
        'keywords': keywords,
        'categoryId': category,
        'paginationInput.entriesPerPage': '20',
        'sortOrder': 'EndTimeSoonest',
        'itemFilter(0).name': 'Condition',
        'itemFilter(0).value': condition.toLowerCase() === 'new' ? 'New' : 'Used',
        'itemFilter(1).name': 'ListingType',
        'itemFilter(1).value(0)': 'FixedPrice',
        'itemFilter(1).value(1)': 'Auction',
        'itemFilter(2).name': 'MinPrice',
        'itemFilter(2).value': '5.00',
        'itemFilter(2).paramName': 'Currency',
        'itemFilter(2).paramValue': 'EUR'
      };

      console.log(`🔍 Searching eBay: ${gameTitle} - ${platform}`);
      console.log(`🌐 eBay API URL: ${this.baseUrl}`);
      console.log(`📋 Search keywords: "${keywords}"`);
      console.log(`📦 Category: ${category}, Condition: ${condition}`);

      const response = await axios.get(this.baseUrl, {
        params: params,
        timeout: 15000,
        headers: {
          'User-Agent': 'GameCollectionAPI/1.0 (compatible; Price Estimation Bot)',
        }
      });

      const data = response.data;
      
      if (!data.findItemsByKeywordsResponse?.[0]?.searchResult?.[0]?.item) {
        console.log('❌ eBay: No search results found');
        return null;
      }

      const items = data.findItemsByKeywordsResponse[0].searchResult[0].item;
      console.log(`📦 eBay: Found ${items.length} raw results`);

      // Filter and process results
      const validPrices = [];
      
      items.forEach(item => {
        try {
          const title = item.title?.[0]?.toLowerCase() || '';
          const price = parseFloat(item.sellingStatus?.[0]?.currentPrice?.[0]?.__value__ || '0');
          const currency = item.sellingStatus?.[0]?.currentPrice?.[0]?.['@currencyId'] || 'EUR';
          
          if (!price || price <= 0) return;
          
          // Filter by platform keywords
          const titleHasPlatform = platformKeywords.some(keyword => 
            title.includes(keyword.toLowerCase())
          );
          
          if (!titleHasPlatform) {
            console.log(`⚠️  eBay: Skipping '${title.substring(0, 50)}...' - no platform match`);
            return;
          }
          
          // Skip accessories and non-game items if looking for games
          const isAccessory = ['cable', 'controller', 'charger', 'case', 'manual only', 'box only'].some(word => 
            title.includes(word)
          );
          
          if (isAccessory) {
            console.log(`⚠️  eBay: Skipping '${title.substring(0, 50)}...' - accessory detected`);
            return;
          }
          
          // Filter by region if specified (SP = Spain)
          if (platform.toLowerCase().includes(' sp')) {
            const hasSpanishRegion = title.includes(' sp') || title.includes('españa') || title.includes('spain') || title.includes('pal esp');
            const hasOtherRegion = title.includes(' uk') || title.includes(' usa') || title.includes(' jp') || title.includes(' ntsc') || title.includes(' pal uk');
            
            if (hasOtherRegion && !hasSpanishRegion) {
              return; // Skip non-Spanish regions when looking for SP
            }
          }
          
          // Convert to EUR if needed (basic conversion)
          let eurPrice = price;
          if (currency === 'USD') {
            eurPrice = price * 0.85; // Rough USD to EUR conversion
          } else if (currency === 'GBP') {
            eurPrice = price * 1.15; // Rough GBP to EUR conversion
          }
          
          validPrices.push({
            price: eurPrice,
            title: title,
            source: 'ebay',
            currency: currency,
            originalPrice: price
          });
          
        } catch (error) {
          console.error('❌ eBay: Error processing item:', error.message);
        }
      });

      console.log(`📦 eBay: Found ${validPrices.length} valid products after filtering`);

      if (validPrices.length === 0) {
        return null;
      }

      // Take top 10 results for better averaging
      const topResults = validPrices.slice(0, 10);
      const avgPrice = topResults.reduce((sum, p) => sum + p.price, 0) / topResults.length;
      
      console.log(`✅ eBay: Found ${validPrices.length} filtered results (using top ${topResults.length}), avg: €${avgPrice.toFixed(2)}`);

      return {
        source: 'ebay',
        averagePrice: Math.round(avgPrice),
        results: topResults.length,
        totalFound: validPrices.length,
        confidence: Math.min(topResults.length * 15, 85) // eBay has good data but lower confidence than specialized stores
      };

    } catch (error) {
      console.error('❌ eBay API error:', error.message);
      
      // Check if it's a rate limit error
      if (error.message.includes('rate limit')) {
        throw error; // Re-throw rate limit errors
      }
      
      return null;
    }
  }

  async getGamePrice(gameTitle, platform, condition = 'CIB') {
    console.log(`\n🛒 === STARTING EBAY PRICE SEARCH ===`);
    console.log(`📋 Game: ${gameTitle}`);
    console.log(`🎮 Platform: ${platform}`);
    console.log(`📦 Condition: ${condition}`);
    console.log(`⏰ Timestamp: ${new Date().toISOString()}`);

    try {
      const result = await this.searchEbayPrices(gameTitle, platform, condition);
      
      if (!result) {
        console.log('\n❌ === EBAY SEARCH FAILED ===');
        console.log('❌ No price data found from eBay');
        return null;
      }

      console.log(`\n💰 === EBAY PRICE FOUND ===`);
      console.log(`💰 Estimated price: €${result.averagePrice}`);
      console.log(`📊 Source: ${result.source}`);
      console.log(`🔢 Results used: ${result.results} of ${result.totalFound} found`);
      console.log(`🎯 Confidence: ${result.confidence}%`);
      console.log(`✅ === EBAY SUCCESS ===\n`);

      return {
        estimatedPrice: result.averagePrice,
        sources: [result.source],
        confidence: result.confidence,
        condition: condition,
        rawData: [result]
      };

    } catch (error) {
      console.log(`\n💥 === EBAY ERROR ===`);
      console.error('❌ eBay price search failed:', error.message);
      console.log(`❌ === END ERROR ===\n`);
      return null;
    }
  }
}

module.exports = EbayPriceService;