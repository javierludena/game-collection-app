const { CollectionItem, Platform, Category, Region } = require('../models');

class CollectionService {
  async getAllItems(filters = {}, options = {}) {
    try {
      const items = await CollectionItem.findAll(filters, options);
      return {
        success: true,
        data: items,
        count: items.length
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getItemById(id) {
    try {
      const item = await CollectionItem.findById(id);
      if (!item) {
        return {
          success: false,
          error: 'Item not found'
        };
      }

      return {
        success: true,
        data: item
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async createItem(itemData) {
    try {
      // Validar que existan las referencias
      const [platform, category, region] = await Promise.all([
        Platform.findById(itemData.platformId),
        Category.findById(itemData.categoryId),
        Region.findById(itemData.regionId)
      ]);

      if (!platform) {
        return { success: false, error: 'Platform not found' };
      }
      if (!category) {
        return { success: false, error: 'Category not found' };
      }
      if (!region) {
        return { success: false, error: 'Region not found' };
      }

      const item = new CollectionItem(itemData);
      await item.save();

      return {
        success: true,
        data: item,
        message: 'Item created successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async updateItem(id, itemData) {
    try {
      const item = await CollectionItem.findById(id);
      if (!item) {
        return {
          success: false,
          error: 'Item not found'
        };
      }

      // Actualizar propiedades
      Object.keys(itemData).forEach(key => {
        if (itemData[key] !== undefined) {
          item[key] = itemData[key];
        }
      });

      await item.save();

      return {
        success: true,
        data: item,
        message: 'Item updated successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async deleteItem(id) {
    try {
      const item = await CollectionItem.findById(id);
      if (!item) {
        return {
          success: false,
          error: 'Item not found'
        };
      }

      await item.delete();

      return {
        success: true,
        message: 'Item deleted successfully'
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getItemsByPlatform(platformId) {
    try {
      const platform = await Platform.findById(platformId);
      if (!platform) {
        return {
          success: false,
          error: 'Platform not found'
        };
      }

      const items = await CollectionItem.findByPlatform(platformId);

      return {
        success: true,
        data: {
          platform: platform,
          items: items,
          count: items.length
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async searchItems(searchTerm, filters = {}) {
    try {
      const searchFilters = {
        ...filters,
        search: searchTerm
      };

      const items = await CollectionItem.findAll(searchFilters);

      return {
        success: true,
        data: items,
        count: items.length,
        searchTerm: searchTerm
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getPlatforms() {
    try {
      const platforms = await Platform.findAll();
      return {
        success: true,
        data: platforms
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getCategories() {
    try {
      const categories = await Category.findAll();
      return {
        success: true,
        data: categories
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getRegions() {
    try {
      const regions = await Region.findAll();
      return {
        success: true,
        data: regions
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async getFiltersData() {
    try {
      const [platforms, categories, regions] = await Promise.all([
        this.getPlatforms(),
        this.getCategories(),
        this.getRegions()
      ]);

      return {
        success: true,
        data: {
          platforms: platforms.data,
          categories: categories.data,
          regions: regions.data,
          ownershipConditions: [
            { value: 'CIB', label: 'Complete in Box' },
            { value: 'New', label: 'New/Sealed' },
            { value: 'Loose', label: 'Loose' },
            { value: 'Loose+', label: 'Loose with Manual' },
            { value: 'M+B', label: 'Manual + Box' },
            { value: 'Boxed', label: 'Boxed' }
          ]
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  async validateItemData(itemData) {
    const errors = [];

    if (!itemData.title || itemData.title.trim() === '') {
      errors.push('Title is required');
    }

    if (!itemData.platformId) {
      errors.push('Platform is required');
    }

    if (!itemData.categoryId) {
      errors.push('Category is required');
    }

    if (!itemData.regionId) {
      errors.push('Region is required');
    }

    if (!itemData.ownershipCondition) {
      errors.push('Ownership condition is required');
    } else {
      const validConditions = ['CIB', 'New', 'Loose', 'Loose+', 'M+B', 'Boxed'];
      if (!validConditions.includes(itemData.ownershipCondition)) {
        errors.push('Invalid ownership condition');
      }
    }

    if (itemData.estimatedValue && (isNaN(itemData.estimatedValue) || itemData.estimatedValue < 0)) {
      errors.push('Estimated value must be a positive number');
    }

    return {
      isValid: errors.length === 0,
      errors: errors
    };
  }
}

module.exports = CollectionService;