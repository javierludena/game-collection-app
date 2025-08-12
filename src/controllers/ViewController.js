const { CollectionService, CollectionAnalysisService } = require('../services');

class ViewController {
  constructor() {
    this.collectionService = new CollectionService();
    this.analysisService = new CollectionAnalysisService();
  }

  async renderDashboard(req, res) {
    try {
      const analysis = await this.analysisService.getCompleteAnalysis();

      res.render('dashboard', {
        title: 'Game Collection Dashboard',
        analysis: analysis
      });
    } catch (error) {
      res.status(500).render('error', {
        title: 'Error',
        message: 'Failed to load dashboard',
        error: error
      });
    }
  }

  async renderCollection(req, res) {
    try {
      const filters = {
        platform_id: req.query.platform_id,
        category: req.query.category,
        ownership_condition: req.query.ownership_condition,
        search: req.query.search
      };

      const options = {
        sort: req.query.sort || 'title',
        order: req.query.order || 'ASC'
      };

      // Limpiar filtros vacíos
      Object.keys(filters).forEach(key => {
        if (!filters[key]) delete filters[key];
      });

      const [itemsResult, filtersData] = await Promise.all([
        this.collectionService.getAllItems(filters, options),
        this.collectionService.getFiltersData()
      ]);

      res.render('collection', {
        title: 'My Collection',
        items: itemsResult.data || [],
        count: itemsResult.count || 0,
        filters: filters,
        filtersData: filtersData.data || {},
        currentSort: options.sort,
        currentOrder: options.order
      });
    } catch (error) {
      res.status(500).render('error', {
        title: 'Error',
        message: 'Failed to load collection',
        error: error
      });
    }
  }

  async renderItemDetail(req, res) {
    try {
      const result = await this.collectionService.getItemById(req.params.id);

      if (!result.success) {
        return res.status(404).render('error', {
          title: 'Item Not Found',
          message: 'The requested item was not found'
        });
      }

      res.render('item-detail', {
        title: `${result.data.title} - Item Details`,
        item: result.data
      });
    } catch (error) {
      res.status(500).render('error', {
        title: 'Error',
        message: 'Failed to load item details',
        error: error
      });
    }
  }

  async renderAddItem(req, res) {
    try {
      const filtersData = await this.collectionService.getFiltersData();

      res.render('add-item', {
        title: 'Add New Item',
        filtersData: filtersData.data || {}
      });
    } catch (error) {
      res.status(500).render('error', {
        title: 'Error',
        message: 'Failed to load add item form',
        error: error
      });
    }
  }

  async renderEditItem(req, res) {
    try {
      const [itemResult, filtersData] = await Promise.all([
        this.collectionService.getItemById(req.params.id),
        this.collectionService.getFiltersData()
      ]);

      if (!itemResult.success) {
        return res.status(404).render('error', {
          title: 'Item Not Found',
          message: 'The requested item was not found'
        });
      }

      res.render('edit-item', {
        title: `Edit ${itemResult.data.title}`,
        item: itemResult.data,
        filtersData: filtersData.data || {}
      });
    } catch (error) {
      res.status(500).render('error', {
        title: 'Error',
        message: 'Failed to load edit item form',
        error: error
      });
    }
  }

  async renderPlatformDetail(req, res) {
    try {
      const result = await this.collectionService.getItemsByPlatform(req.params.platformId);

      if (!result.success) {
        return res.status(404).render('error', {
          title: 'Platform Not Found',
          message: 'The requested platform was not found'
        });
      }

      res.render('platform-detail', {
        title: `${result.data.platform.name} - Platform Details`,
        platform: result.data.platform,
        items: result.data.items,
        count: result.data.count
      });
    } catch (error) {
      res.status(500).render('error', {
        title: 'Error',
        message: 'Failed to load platform details',
        error: error
      });
    }
  }

  async renderAnalysis(req, res) {
    try {
      const analysis = await this.analysisService.getCompleteAnalysis();

      res.render('analysis', {
        title: 'Collection Analysis',
        analysis: analysis
      });
    } catch (error) {
      res.status(500).render('error', {
        title: 'Error',
        message: 'Failed to load analysis',
        error: error
      });
    }
  }

  renderAbout(req, res) {
    res.render('about', {
      title: 'About Game Collection Manager',
      version: process.env.npm_package_version || '1.0.0'
    });
  }
}

module.exports = ViewController;