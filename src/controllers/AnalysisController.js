const { DataService } = require('../services');

class AnalysisController {
  constructor() {
    this.dataService = new DataService();
  }

  async getCollectionStats(req, res) {
    try {
      const stats = await this.dataService.getStats();

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      console.error('Error getting collection stats:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async getPlatformAnalysis(req, res) {
    try {
      const analysis = await this.dataService.getPlatformAnalysis();

      res.json({
        success: true,
        data: analysis
      });
    } catch (error) {
      console.error('Error getting platform analysis:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async getValueAnalysis(req, res) {
    try {
      // Por ahora devolvemos datos básicos, luego implementaremos el análisis de valores
      const stats = await this.dataService.getStats();
      const analysis = {
        totalValue: stats.totalValue,
        averageValue: stats.averageValue,
        highestValue: stats.totalValue > 0 ? stats.totalValue : 0,
        lowestValue: 0
      };

      res.json({
        success: true,
        data: analysis
      });
    } catch (error) {
      console.error('Error getting value analysis:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async getTimelineData(req, res) {
    try {
      const timelineData = await this.dataService.getTimelineData();

      res.json({
        success: true,
        data: timelineData
      });
    } catch (error) {
      console.error('Error getting timeline data:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async getRecommendations(req, res) {
    try {
      // Por ahora devolvemos recomendaciones básicas
      const recommendations = [
        "Considera diversificar tu colección con más plataformas",
        "Los juegos CIB mantienen mejor su valor a largo plazo",
        "Busca ofertas en juegos clásicos que aumenten de precio"
      ];

      res.json({
        success: true,
        data: recommendations
      });
    } catch (error) {
      console.error('Error getting recommendations:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async getCompleteAnalysis(req, res) {
    try {
      // Combinar todos los análisis disponibles
      const [stats, platformAnalysis, timelineData] = await Promise.all([
        this.dataService.getStats(),
        this.dataService.getPlatformAnalysis(),
        this.dataService.getTimelineData()
      ]);

      const analysis = {
        stats,
        platformAnalysis,
        timeline: timelineData,
        recommendations: [
          "Considera diversificar tu colección con más plataformas",
          "Los juegos CIB mantienen mejor su valor a largo plazo"
        ]
      };

      res.json({
        success: true,
        data: analysis
      });
    } catch (error) {
      console.error('Error getting complete analysis:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  async getGameValue(req, res) {
    try {
      const { title, ownershipCondition } = req.query;

      if (!title || !ownershipCondition) {
        return res.status(400).json({
          success: false,
          error: 'Title and ownership condition are required'
        });
      }

      // Estimación básica de valor (luego implementaremos con scraping)
      let baseValue = 25; // Valor base
      
      if (ownershipCondition === 'CIB') baseValue *= 1.5;
      else if (ownershipCondition === 'New') baseValue *= 2;
      else if (ownershipCondition === 'Loose') baseValue *= 0.6;

      res.json({
        success: true,
        data: {
          title: title,
          ownershipCondition: ownershipCondition,
          estimatedValue: Math.round(baseValue)
        }
      });
    } catch (error) {
      console.error('Error getting game value:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }
}

module.exports = AnalysisController;