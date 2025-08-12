const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');

class DataService {
  constructor() {
    this.dataDir = path.join(__dirname, '../../data');
    this.collectionFile = path.join(this.dataDir, 'collection.json');
    this.platformsFile = path.join(this.dataDir, 'platforms.json');
  }

  async readJSON(filePath) {
    try {
      const data = await fs.readFile(filePath, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      if (error.code === 'ENOENT') {
        return [];
      }
      throw error;
    }
  }

  async writeJSON(filePath, data) {
    await fs.writeFile(filePath, JSON.stringify(data, null, 2));
  }

  async getAllItems(filters = {}) {
    let items = await this.readJSON(this.collectionFile);
    
    // Aplicar filtros
    if (filters.platform) {
      items = items.filter(item => item.platform === filters.platform);
    }
    
    if (filters.category) {
      items = items.filter(item => item.category === filters.category);
    }
    
    if (filters.search) {
      const searchTerm = filters.search.toLowerCase();
      items = items.filter(item => 
        item.title.toLowerCase().includes(searchTerm) ||
        item.platform.toLowerCase().includes(searchTerm)
      );
    }

    if (filters.ownershipCondition) {
      items = items.filter(item => item.ownershipCondition === filters.ownershipCondition);
    }

    return items;
  }

  async getItemById(id) {
    const items = await this.readJSON(this.collectionFile);
    return items.find(item => item.id === id);
  }

  async addItem(itemData) {
    const items = await this.readJSON(this.collectionFile);
    const newItem = {
      id: uuidv4(),
      ...itemData,
      createdAt: new Date().toISOString()
    };
    
    items.push(newItem);
    await this.writeJSON(this.collectionFile, items);
    return newItem;
  }

  async updateItem(id, itemData) {
    const items = await this.readJSON(this.collectionFile);
    const index = items.findIndex(item => item.id === id);
    
    if (index === -1) {
      throw new Error('Item not found');
    }
    
    items[index] = {
      ...items[index],
      ...itemData,
      updatedAt: new Date().toISOString()
    };
    
    await this.writeJSON(this.collectionFile, items);
    return items[index];
  }

  async deleteItem(id) {
    const items = await this.readJSON(this.collectionFile);
    const index = items.findIndex(item => item.id === id);
    
    if (index === -1) {
      throw new Error('Item not found');
    }
    
    const deletedItem = items.splice(index, 1)[0];
    await this.writeJSON(this.collectionFile, items);
    return deletedItem;
  }

  async getPlatforms() {
    return await this.readJSON(this.platformsFile);
  }

  async getStats() {
    const items = await this.getAllItems();
    const games = items.filter(item => item.category === 'Games');
    const systems = items.filter(item => item.category === 'Systems');
    
    const totalValue = items.reduce((sum, item) => sum + (item.estimatedValue || 0), 0);
    const avgValue = games.length > 0 ? totalValue / games.length : 0;
    
    const platforms = [...new Set(items.map(item => item.platform))];

    return {
      totalItems: items.length,
      totalGames: games.length,
      totalSystems: systems.length,
      totalPlatforms: platforms.length,
      totalValue: totalValue,
      averageValue: Math.round(avgValue)
    };
  }

  async getPlatformAnalysis() {
    const items = await this.getAllItems();
    const platformStats = {};

    items.forEach(item => {
      if (!platformStats[item.platform]) {
        platformStats[item.platform] = {
          name: item.platform,
          totalItems: 0,
          games: 0,
          systems: 0,
          accessories: 0,
          totalValue: 0,
          cibGames: 0
        };
      }

      const stats = platformStats[item.platform];
      stats.totalItems++;
      stats.totalValue += item.estimatedValue || 0;

      switch (item.category) {
        case 'Games':
          stats.games++;
          if (item.ownershipCondition === 'CIB' || item.ownershipCondition === 'New') {
            stats.cibGames++;
          }
          break;
        case 'Systems':
          stats.systems++;
          break;
        default:
          stats.accessories++;
      }
    });

    return Object.values(platformStats).map(platform => ({
      ...platform,
      cibPercentage: platform.games > 0 ? Math.round((platform.cibGames / platform.games) * 100) : 0,
      efficiency: this.calculateEfficiency(platform.games, platform.cibGames / platform.games * 100)
    })).sort((a, b) => b.games - a.games);
  }

  calculateEfficiency(gamesCount, cibPercentage) {
    const score = (gamesCount * 0.7) + (cibPercentage * 0.3);
    if (score >= 80) return { label: 'Alta', class: 'high' };
    if (score >= 50) return { label: 'Media', class: 'medium' };
    return { label: 'Baja', class: 'low' };
  }

  async getTimelineData() {
    const items = await this.getAllItems();
    const timeline = {};

    items.forEach(item => {
      if (item.acquisitionDate) {
        const month = item.acquisitionDate.substring(0, 7); // YYYY-MM
        if (!timeline[month]) {
          timeline[month] = { count: 0, value: 0 };
        }
        timeline[month].count++;
        timeline[month].value += item.estimatedValue || 0;
      }
    });

    return Object.entries(timeline)
      .map(([month, data]) => ({
        month,
        count: data.count,
        value: data.value
      }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }
}

module.exports = DataService;