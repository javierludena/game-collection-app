const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');

const DataService = require('./services/DataService');
const PriceScraper = require('./services/PriceScraper');

const app = express();
const PORT = process.env.PORT || 3000;
const dataService = new DataService();
const priceScraper = new PriceScraper();

// Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

app.use(cors());
app.use(compression());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

// Static files
app.use(express.static(path.join(__dirname, '../public')));

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../views'));

// Routes
app.get('/', async (req, res) => {
  try {
    const [stats, platformAnalysis, timelineData] = await Promise.all([
      dataService.getStats(),
      dataService.getPlatformAnalysis(),
      dataService.getTimelineData()
    ]);

    res.render('dashboard', {
      title: 'Game Collection Dashboard',
      stats,
      platformAnalysis,
      timelineData
    });
  } catch (error) {
    res.status(500).render('error', { 
      title: 'Error', 
      message: 'Failed to load dashboard',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
});

app.get('/collection', async (req, res) => {
  try {
    const filters = {
      platform: req.query.platform,
      category: req.query.category,
      search: req.query.search,
      ownershipCondition: req.query.ownershipCondition
    };

    const [items, platforms] = await Promise.all([
      dataService.getAllItems(filters),
      dataService.getPlatforms()
    ]);

    res.render('collection', {
      title: 'My Collection',
      items,
      platforms,
      filters,
      categories: ['Games', 'Systems', 'Controllers', 'Game Accessories'],
      ownershipConditions: ['CIB', 'New', 'Loose', 'Loose+', 'M+B', 'Boxed']
    });
  } catch (error) {
    res.status(500).render('error', { 
      title: 'Error', 
      message: 'Failed to load collection',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
});

app.get('/item/:id', async (req, res) => {
  try {
    const item = await dataService.getItemById(req.params.id);
    if (!item) {
      return res.status(404).render('error', {
        title: 'Item Not Found',
        message: 'The requested item was not found'
      });
    }

    res.render('item-detail', {
      title: `${item.title} - Details`,
      item
    });
  } catch (error) {
    res.status(500).render('error', { 
      title: 'Error', 
      message: 'Failed to load item',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
});

app.get('/add', async (req, res) => {
  try {
    const platforms = await dataService.getPlatforms();
    res.render('add-item', {
      title: 'Add New Item',
      platforms,
      categories: ['Games', 'Systems', 'Controllers', 'Game Accessories'],
      regions: ['PAL España', 'NTSC USA', 'NTSC-J'],
      ownershipConditions: ['CIB', 'New', 'Loose', 'Loose+', 'M+B', 'Boxed']
    });
  } catch (error) {
    res.status(500).render('error', { 
      title: 'Error', 
      message: 'Failed to load add form',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
});

app.get('/edit/:id', async (req, res) => {
  try {
    const [item, platforms] = await Promise.all([
      dataService.getItemById(req.params.id),
      dataService.getPlatforms()
    ]);

    if (!item) {
      return res.status(404).render('error', {
        title: 'Item Not Found',
        message: 'The requested item was not found'
      });
    }

    res.render('edit-item', {
      title: `Edit ${item.title}`,
      item,
      platforms,
      categories: ['Games', 'Systems', 'Controllers', 'Game Accessories'],
      regions: ['PAL España', 'NTSC USA', 'NTSC-J'],
      ownershipConditions: ['CIB', 'New', 'Loose', 'Loose+', 'M+B', 'Boxed']
    });
  } catch (error) {
    res.status(500).render('error', { 
      title: 'Error', 
      message: 'Failed to load edit form',
      error: process.env.NODE_ENV === 'development' ? error : {}
    });
  }
});

// API Routes
app.get('/api/collection', async (req, res) => {
  try {
    const filters = {
      platform: req.query.platform,
      category: req.query.category,
      search: req.query.search,
      ownershipCondition: req.query.ownershipCondition
    };

    const items = await dataService.getAllItems(filters);
    res.json({ success: true, data: items, count: items.length });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/collection', async (req, res) => {
  try {
    console.log('\n🎮 === NEW ITEM ADDITION REQUEST ===');
    console.log('📝 Request body:', JSON.stringify(req.body, null, 2));
    
    // Add item first with manual estimated value if provided
    const newItem = await dataService.addItem(req.body);
    console.log('✅ Item added to collection with ID:', newItem.id);
    
    // If no estimated value provided or user wants auto-estimation, try scraping
    const shouldScrape = !req.body.estimatedValue || req.body.autoEstimate === 'true';
    console.log('🤔 Scraping decision:');
    console.log('   - Has estimatedValue:', !!req.body.estimatedValue, `(${req.body.estimatedValue})`);
    console.log('   - autoEstimate flag:', req.body.autoEstimate);
    console.log('   - shouldScrape:', shouldScrape);
    
    if (shouldScrape && newItem.title && newItem.platform && newItem.category === 'Games') {
      console.log('\n🚀 CONDITIONS MET FOR SCRAPING:');
      console.log('   ✅ shouldScrape:', shouldScrape);
      console.log('   ✅ has title:', !!newItem.title);
      console.log('   ✅ has platform:', !!newItem.platform);
      console.log('   ✅ is game:', newItem.category === 'Games');
      console.log(`🎯 Starting price scraping for: ${newItem.title} (${newItem.platform})`);
      
      try {
        const priceData = await priceScraper.getGamePrice(
          newItem.title,
          newItem.platform,
          newItem.ownershipCondition || 'CIB'
        );
        
        if (priceData && priceData.estimatedPrice) {
          console.log('\n💰 SCRAPING SUCCESS - Updating item with price data:');
          console.log('   💵 Price:', priceData.estimatedPrice);
          console.log('   📊 Sources:', priceData.sources.join(', '));
          console.log('   🎯 Confidence:', priceData.confidence + '%');
          
          // Update item with scraped price data
          const updatedItem = await dataService.updateItem(newItem.id, {
            estimatedValue: priceData.estimatedPrice,
            priceSource: priceData.sources.join(', '),
            priceConfidence: priceData.confidence,
            lastPriceUpdate: new Date().toISOString(),
            notes: newItem.notes ? 
              `${newItem.notes}\n\n[Auto-estimated: €${priceData.estimatedPrice} from ${priceData.sources.join(', ')} - ${priceData.confidence}% confidence]` :
              `[Auto-estimated: €${priceData.estimatedPrice} from ${priceData.sources.join(', ')} - ${priceData.confidence}% confidence]`
          });
          
          console.log(`💰 Price updated: €${priceData.estimatedPrice} (${priceData.confidence}% confidence)`);
          
          return res.status(201).json({ 
            success: true, 
            data: updatedItem,
            priceEstimation: {
              estimated: true,
              price: priceData.estimatedPrice,
              sources: priceData.sources,
              confidence: priceData.confidence
            }
          });
        } else {
          console.log('\n❌ SCRAPING RETURNED NO DATA');
          console.log('❌ No price data found from scraping');
        }
      } catch (scrapeError) {
        console.log('\n💥 SCRAPING ERROR OCCURRED:');
        console.error('❌ Price scraping failed:', scrapeError.message);
        console.error('🔍 Error details:', scrapeError.stack);
        // Continue without price estimation
      }
    } else {
      console.log('\n⏭️  SKIPPING SCRAPING:');
      console.log('   - shouldScrape:', shouldScrape);
      console.log('   - has title:', !!newItem.title);
      console.log('   - has platform:', !!newItem.platform);
      console.log('   - is game:', newItem.category === 'Games');
    }
    
    console.log('\n✅ === REQUEST COMPLETED ===');
    console.log('🔄 Sending response with final item data\n');
    
    res.status(201).json({ 
      success: true, 
      data: newItem,
      priceEstimation: {
        estimated: false,
        reason: shouldScrape ? 'No price data found' : 'Manual value provided'
      }
    });
  } catch (error) {
    console.log('\n💥 === API ERROR ===');
    console.error('❌ Error adding item:', error.message);
    console.error('🔍 Full error:', error.stack);
    console.log('===================\n');
    res.status(400).json({ success: false, error: error.message });
  }
});

app.put('/api/collection/:id', async (req, res) => {
  try {
    const updatedItem = await dataService.updateItem(req.params.id, req.body);
    res.json({ success: true, data: updatedItem });
  } catch (error) {
    res.status(404).json({ success: false, error: error.message });
  }
});

app.delete('/api/collection/:id', async (req, res) => {
  try {
    await dataService.deleteItem(req.params.id);
    res.json({ success: true, message: 'Item deleted successfully' });
  } catch (error) {
    res.status(404).json({ success: false, error: error.message });
  }
});

app.get('/api/stats', async (req, res) => {
  try {
    const stats = await dataService.getStats();
    res.json({ success: true, data: stats });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/analysis/platforms', async (req, res) => {
  try {
    const analysis = await dataService.getPlatformAnalysis();
    res.json({ success: true, data: analysis });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/analysis/timeline', async (req, res) => {
  try {
    const timeline = await dataService.getTimelineData();
    res.json({ success: true, data: timeline });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Logs capture array
let scrapingLogs = [];

function captureLog(message) {
  scrapingLogs.push(`${new Date().toISOString()} - ${message}`);
  console.log(message);
  // Keep only last 50 logs
  if (scrapingLogs.length > 50) {
    scrapingLogs = scrapingLogs.slice(-50);
  }
}

// Get scraping logs endpoint
app.get('/api/scraping/logs', (req, res) => {
  res.json({
    success: true,
    logs: scrapingLogs,
    totalLogs: scrapingLogs.length
  });
});

// Clear scraping logs endpoint
app.delete('/api/scraping/logs', (req, res) => {
  scrapingLogs = [];
  res.json({
    success: true,
    message: 'Logs cleared'
  });
});

// Test scraping endpoint
app.get('/api/scraping/test', async (req, res) => {
  try {
    captureLog('\n🧪 === SCRAPING TEST ENDPOINT CALLED ===');
    
    // Get query parameters
    const { title, platform, condition = 'CIB' } = req.query;
    
    // Validation
    if (!title) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required parameter: title',
        usage: 'GET /api/scraping/test?title=GameTitle&platform=PlatformName&condition=CIB'
      });
    }
    
    if (!platform) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required parameter: platform',
        usage: 'GET /api/scraping/test?title=GameTitle&platform=PlatformName&condition=CIB'
      });
    }
    
    captureLog(`📋 Test parameters:`);
    captureLog(`   🎮 Title: ${title}`);
    captureLog(`   🕹️  Platform: ${platform}`);
    captureLog(`   📦 Condition: ${condition}`);
    
    // Perform scraping
    captureLog(`\n🚀 Starting test scraping...`);
    const startTime = Date.now();
    
    const priceData = await priceScraper.getGamePrice(title, platform, condition);
    
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    captureLog(`\n⏱️  Scraping completed in ${duration}ms`);
    
    if (priceData && priceData.estimatedPrice) {
      captureLog(`\n✅ === SCRAPING TEST SUCCESS ===`);
      captureLog(`💰 Estimated price: €${priceData.estimatedPrice}`);
      captureLog(`📊 Sources: ${priceData.sources.join(', ')}`);
      captureLog(`🎯 Confidence: ${priceData.confidence}%`);
      
      return res.json({
        success: true,
        message: 'Scraping test completed successfully',
        data: {
          gameTitle: title,
          platform: platform,
          condition: condition,
          estimatedPrice: priceData.estimatedPrice,
          sources: priceData.sources,
          confidence: priceData.confidence,
          duration: duration + 'ms',
          timestamp: new Date().toISOString(),
          rawData: priceData.rawData
        }
      });
    } else {
      captureLog(`\n❌ === SCRAPING TEST FAILED ===`);
      captureLog(`❌ No price data found`);
      
      return res.json({
        success: false,
        message: 'No price data found from any source',
        data: {
          gameTitle: title,
          platform: platform,
          condition: condition,
          estimatedPrice: null,
          sources: [],
          confidence: 0,
          duration: duration + 'ms',
          timestamp: new Date().toISOString(),
          reason: 'No results from Wallapop or TodoConsolas'
        }
      });
    }
    
  } catch (error) {
    captureLog(`\n💥 === SCRAPING TEST ERROR ===`);
    captureLog(`❌ Error: ${error.message}`);
    captureLog(`🔍 Stack: ${error.stack}`);
    
    res.status(500).json({
      success: false,
      message: 'Scraping test failed with error',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

app.get('/api/filters', async (req, res) => {
  try {
    const items = await dataService.getAllItems();
    const platforms = await dataService.getPlatforms();
    
    // Extraer valores únicos de la colección
    const categories = [...new Set(items.map(item => item.category))];
    const regions = [...new Set(items.map(item => item.region))];
    const ownershipConditions = [...new Set(items.map(item => item.ownershipCondition))];

    res.json({
      success: true,
      data: {
        platforms: platforms,
        categories: categories,
        regions: regions,
        ownershipConditions: ownershipConditions
      }
    });
  } catch (error) {
    console.error('Error getting filters data:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/catalog/search', async (req, res) => {
  try {
    const fs = require('fs').promises;
    const catalogPath = path.join(__dirname, '../data/catalog.json');
    const catalogData = await fs.readFile(catalogPath, 'utf8');
    const catalog = JSON.parse(catalogData);
    
    const query = req.query.q ? req.query.q.toLowerCase() : '';
    const platform = req.query.platform;
    
    let results = catalog;
    
    if (query) {
      results = results.filter(game => 
        game.title.toLowerCase().includes(query) ||
        (game.publisher && game.publisher.toLowerCase().includes(query)) ||
        (game.developer && game.developer.toLowerCase().includes(query))
      );
    }
    
    if (platform) {
      results = results.filter(game => game.platform === platform);
    }
    
    // Limit results to 10 for performance
    results = results.slice(0, 10);
    
    res.json({ success: true, data: results });
  } catch (error) {
    console.error('Error searching catalog:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Error handling
app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Page Not Found',
    message: 'The page you are looking for does not exist'
  });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).render('error', {
    title: 'Internal Server Error',
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err : {}
  });
});

app.listen(PORT, () => {
  console.log(`🎮 Game Collection server running on port ${PORT}`);
  console.log(`🌐 Open http://localhost:${PORT} in your browser`);
  console.log(`💰 Price scraping enabled for Spanish market`);
});

// Cleanup on exit
process.on('SIGINT', async () => {
  console.log('🛑 Shutting down server...');
  await priceScraper.cleanup();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('🛑 Shutting down server...');
  await priceScraper.cleanup();
  process.exit(0);
});

module.exports = app;