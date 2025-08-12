const { DataService } = require('../services');
const { validationResult } = require('express-validator');

class CollectionController {
  constructor() {
    this.dataService = new DataService();
  }

  async getAllItems(req, res) {
    try {
      const filters = {
        platform: req.query.platform,
        category: req.query.category,
        ownershipCondition: req.query.ownership_condition,
        search: req.query.search
      };

      // Limpiar filtros vacíos
      Object.keys(filters).forEach(key => {
        if (!filters[key]) delete filters[key];
      });

      const items = await this.dataService.getAllItems(filters);

      res.json({
        success: true,
        data: items,
        count: items.length,
        filters: filters
      });
    } catch (error) {
      console.error('Error getting all items:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async getItemById(req, res) {
    try {
      const item = await this.dataService.getItemById(req.params.id);

      if (!item) {
        return res.status(404).json({
          success: false,
          error: 'Item not found'
        });
      }

      res.json({
        success: true,
        data: item
      });
    } catch (error) {
      console.error('Error getting item by ID:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async createItem(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errors.array()
        });
      }

      // Validación básica de campos requeridos
      const { title, platform, category, region, ownershipCondition } = req.body;
      
      if (!title || !platform || !category || !region || !ownershipCondition) {
        return res.status(400).json({
          success: false,
          error: 'Missing required fields',
          details: 'title, platform, category, region, and ownershipCondition are required'
        });
      }

      const newItem = await this.dataService.addItem(req.body);

      res.status(201).json({
        success: true,
        data: newItem,
        message: 'Item created successfully'
      });
    } catch (error) {
      console.error('Error creating item:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async updateItem(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: errors.array()
        });
      }

      const updatedItem = await this.dataService.updateItem(req.params.id, req.body);

      res.json({
        success: true,
        data: updatedItem,
        message: 'Item updated successfully'
      });
    } catch (error) {
      console.error('Error updating item:', error);
      
      if (error.message === 'Item not found') {
        return res.status(404).json({
          success: false,
          error: 'Item not found'
        });
      }

      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async deleteItem(req, res) {
    try {
      const deletedItem = await this.dataService.deleteItem(req.params.id);

      res.json({
        success: true,
        data: deletedItem,
        message: 'Item deleted successfully'
      });
    } catch (error) {
      console.error('Error deleting item:', error);
      
      if (error.message === 'Item not found') {
        return res.status(404).json({
          success: false,
          error: 'Item not found'
        });
      }

      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async getItemsByPlatform(req, res) {
    try {
      const platform = req.params.platformId; // En realidad es el nombre de la plataforma
      const items = await this.dataService.getAllItems({ platform: platform });

      res.json({
        success: true,
        data: items,
        count: items.length
      });
    } catch (error) {
      console.error('Error getting items by platform:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async searchItems(req, res) {
    try {
      const searchTerm = req.query.q;
      if (!searchTerm) {
        return res.status(400).json({
          success: false,
          error: 'Search term is required'
        });
      }

      const filters = {
        platform: req.query.platform,
        category: req.query.category,
        ownershipCondition: req.query.ownership_condition,
        search: searchTerm
      };

      // Limpiar filtros vacíos
      Object.keys(filters).forEach(key => {
        if (!filters[key]) delete filters[key];
      });

      const items = await this.dataService.getAllItems(filters);

      res.json({
        success: true,
        data: items,
        count: items.length,
        searchTerm: searchTerm
      });
    } catch (error) {
      console.error('Error searching items:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async getFiltersData(req, res) {
    try {
      const items = await this.dataService.getAllItems();
      const platforms = await this.dataService.getPlatforms();
      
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
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }
}

module.exports = CollectionController;