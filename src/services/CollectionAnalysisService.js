const { CollectionItem, Platform } = require('../models');

class CollectionAnalysisService {
  constructor() {
    // Base de datos de precios del mercado español (migrada del código original)
    this.priceDatabase = {
      // PlayStation 1
      'Battle Arena Toshinden 2': { cib: 25, loose: 8 },
      'Broken Sword II: The Smoking Mirror': { cib: 35, loose: 12 },
      'Crash Bandicoot 3: Warped': { cib: 45, loose: 15 },
      'Disney\'s Tarzan': { cib: 20, loose: 8 },
      'Disney\'s Action Game: Featuring Hercules [Platinum]': { cib: 15, loose: 6 },
      'Final Fantasy IX': { cib: 120, loose: 40 },
      'Heart of Darkness [Platinum]': { cib: 25, loose: 10 },
      'MediEvil 2': { cib: 80, loose: 25 },
      'Metal Gear Solid': { cib: 85, loose: 30 },
      'Resident Evil 2': { cib: 65, loose: 20 },
      'Resident Evil 3: Nemesis': { cib: 70, loose: 25 },
      'Ridge Racer Type 4': { cib: 55, loose: 18 },
      'Tekken 3 (Platinum)': { cib: 35, loose: 12 },
      'Tomb Raider II': { cib: 30, loose: 10 },

      // PlayStation 2
      'Broken Sword: The Sleeping Dragon': { cib: 20, loose: 8 },
      'Dirge of Cerberus: Final Fantasy VII': { cib: 45, loose: 15 },
      'Grand Theft Auto: San Andreas': { cib: 25, loose: 10 },
      'Kingdom Hearts': { cib: 40, loose: 15 },
      'Metal Gear Solid 3: Snake Eater [Limited Metal Edition]': { cib: 150, loose: 50 },
      'Odin Sphere': { cib: 85, loose: 30 },
      'Silent Hill 2': { cib: 120, loose: 40 },
      'Silent Hill 3': { cib: 100, loose: 35 },
      'Time Crisis 3': { cib: 35, loose: 12 },
      'Time Crisis II': { cib: 30, loose: 10 },
      'Tomb Raider: The Angel of Darkness': { cib: 15, loose: 6 },

      // Nintendo GameCube
      'Donkey Konga': { cib: 30, loose: 12 },
      'Eternal Darkness: Sanity\'s Requiem': { cib: 180, loose: 60 },
      'F-Zero GX [Player\'s Choice]': { cib: 45, loose: 18 },
      'Final Fantasy Crystal Chronicles': { cib: 35, loose: 15 },
      'Fire Emblem: Path of Radiance': { cib: 350, loose: 120 },
      'Metal Gear Solid: The Twin Snakes': { cib: 200, loose: 80 },
      'Metroid Prime': { cib: 60, loose: 25 },
      'Metroid Prime 2: Echoes': { cib: 65, loose: 28 },
      'Pokémon Box: Ruby & Sapphire': { cib: 400, loose: 150 },
      'Pokémon Colosseum': { cib: 120, loose: 40 },
      'Super Mario Sunshine': { cib: 85, loose: 35 },
      'Super Smash Bros. Melee [ELSPA Version]': { cib: 120, loose: 50 },
      'Tales of Symphonia': { cib: 80, loose: 30 },
      'Legend of Zelda: The Wind Waker [Limited Edition]': { cib: 180, loose: 70 },

      // Nintendo 64
      'GoldenEye 007': { cib: 80, loose: 25 },
      'Mario Kart 64': { cib: 120, loose: 40 },
      'Perfect Dark': { cib: 70, loose: 25 },
      'Pokémon Stadium': { cib: 90, loose: 35 },
      'Super Mario 64': { cib: 90, loose: 30 },
      'Legend of Zelda: Ocarina of Time': { cib: 150, loose: 50 },

      // Nintendo Switch
      'Legend of Zelda: Breath of the Wild': { cib: 50, loose: 40 },
      'Legend of Zelda: Tears of the Kingdom': { cib: 60, loose: 50 },
      'Super Mario Odyssey': { cib: 45, loose: 35 },
      'Metroid Dread': { cib: 45, loose: 35 },
      'Bayonetta 3': { cib: 50, loose: 40 }
    };
  }

  getGameValue(title, ownershipCondition) {
    const gamePrice = this.priceDatabase[title];
    if (!gamePrice) return 25; // Valor por defecto

    switch (ownershipCondition) {
      case 'CIB':
      case 'New':
        return gamePrice.cib;
      case 'Loose':
      case 'Loose+':
        return gamePrice.loose;
      case 'M+B':
      case 'Boxed':
        return Math.round(gamePrice.cib * 0.8);
      default:
        return gamePrice.loose;
    }
  }

  calculateEfficiency(gamesCount, cibPercentage) {
    const score = (gamesCount * 0.7) + (cibPercentage * 0.3);
    if (score >= 80) return { label: 'Alta', class: 'high-efficiency' };
    if (score >= 50) return { label: 'Media', class: 'medium-efficiency' };
    return { label: 'Baja', class: 'low-efficiency' };
  }

  getRecommendation(gamesCount, cibPercentage, efficiency) {
    if (efficiency.class === 'high-efficiency') {
      return '🎯 Continuar coleccionando';
    } else if (gamesCount > 15 && cibPercentage < 70) {
      return '📦 Mejorar condición de juegos existentes';
    } else if (gamesCount < 10) {
      return '🚀 Expandir colección';
    } else {
      return '⚖️ Mantener equilibrio';
    }
  }

  async getCollectionStats() {
    const stats = await CollectionItem.getStats();
    return {
      totalItems: parseInt(stats.total_items),
      totalGames: parseInt(stats.total_games),
      totalSystems: parseInt(stats.total_systems),
      totalPlatforms: parseInt(stats.total_platforms),
      totalValue: parseFloat(stats.total_value) || 0,
      averageGameValue: parseFloat(stats.avg_game_value) || 0
    };
  }

  async getPlatformAnalysis() {
    const platformData = await Platform.getAnalysis();
    
    return platformData.map(platform => {
      const cibPercentage = parseFloat(platform.cib_percentage) || 0;
      const gamesCount = parseInt(platform.games_count) || 0;
      const efficiency = this.calculateEfficiency(gamesCount, cibPercentage);
      const recommendation = this.getRecommendation(gamesCount, cibPercentage, efficiency);

      return {
        platformName: platform.platform_name,
        manufacturer: platform.manufacturer,
        totalItems: parseInt(platform.total_items),
        gamesCount: gamesCount,
        accessoriesCount: parseInt(platform.accessories_count),
        cibGames: parseInt(platform.cib_games),
        cibPercentage: cibPercentage,
        totalValue: parseFloat(platform.total_value) || 0,
        efficiency: efficiency,
        recommendation: recommendation
      };
    });
  }

  async getValueAnalysis() {
    const items = await CollectionItem.findAll({ category: 'Games' });
    const platformValues = {};
    let mostValuableGame = { title: '', value: 0 };
    let totalValue = 0;

    items.forEach(item => {
      const value = this.getGameValue(item.title, item.ownershipCondition);
      totalValue += value;

      if (!platformValues[item.platformName]) {
        platformValues[item.platformName] = 0;
      }
      platformValues[item.platformName] += value;

      if (value > mostValuableGame.value) {
        mostValuableGame = { title: item.title, value: value };
      }
    });

    const sortedPlatforms = Object.entries(platformValues)
      .sort((a, b) => b[1] - a[1]);

    const topPlatform = sortedPlatforms.length > 0 ? sortedPlatforms[0] : ['N/A', 0];
    const averageValue = items.length > 0 ? Math.round(totalValue / items.length) : 0;

    return {
      totalValue: totalValue,
      averageValue: averageValue,
      topPlatform: {
        name: topPlatform[0],
        value: topPlatform[1]
      },
      mostValuableGame: mostValuableGame,
      platformValues: Object.fromEntries(sortedPlatforms.slice(0, 8))
    };
  }

  async getTimelineData() {
    const timelineData = await CollectionItem.getTimelineData();
    
    return timelineData.map(entry => ({
      month: entry.month,
      itemsAcquired: parseInt(entry.items_acquired),
      monthValue: parseFloat(entry.month_value) || 0
    }));
  }

  async generateRecommendations() {
    const platformAnalysis = await this.getPlatformAnalysis();
    const valueAnalysis = await this.getValueAnalysis();
    
    const recommendations = [];

    // Encontrar la plataforma más eficiente
    const topEfficiencyPlatform = platformAnalysis
      .filter(p => p.efficiency.class === 'high-efficiency')
      .sort((a, b) => b.gamesCount - a.gamesCount)[0];

    if (topEfficiencyPlatform) {
      recommendations.push({
        title: `🎯 ${topEfficiencyPlatform.platformName}: Máxima Eficiencia`,
        content: `Con ${topEfficiencyPlatform.gamesCount} juegos (€${topEfficiencyPlatform.totalValue.toLocaleString()} de valor) y ${topEfficiencyPlatform.cibPercentage}% en CIB, es tu inversión más sólida. Continúa con títulos exclusivos.`,
        type: 'success'
      });
    }

    // Plataforma más valiosa
    const topValuePlatform = platformAnalysis
      .sort((a, b) => b.totalValue - a.totalValue)[0];

    if (topValuePlatform && topValuePlatform.totalValue > 1000) {
      recommendations.push({
        title: `💎 ${topValuePlatform.platformName}: Joyas Ocultas`,
        content: `Valor actual: €${topValuePlatform.totalValue.toLocaleString()}. Una de tus plataformas más valiosas. Protege tu inversión y busca ediciones especiales.`,
        type: 'info'
      });
    }

    // Plataformas con potencial de mejora
    const improvementCandidates = platformAnalysis
      .filter(p => p.gamesCount > 10 && p.cibPercentage < 70)
      .sort((a, b) => b.gamesCount - a.gamesCount);

    if (improvementCandidates.length > 0) {
      const candidate = improvementCandidates[0];
      recommendations.push({
        title: `📈 ${candidate.platformName}: Potencial de Mejora`,
        content: `Con ${candidate.gamesCount} juegos pero solo ${candidate.cibPercentage}% CIB, upgradeando a CIB podrías aumentar significativamente el valor de tu colección.`,
        type: 'warning'
      });
    }

    // Juego más valioso
    if (valueAnalysis.mostValuableGame.value > 100) {
      recommendations.push({
        title: `🔥 Tesoro de la Colección`,
        content: `${valueAnalysis.mostValuableGame.title} (€${valueAnalysis.mostValuableGame.value}) es tu juego más valioso. Asegúrate de mantenerlo en perfectas condiciones.`,
        type: 'success'
      });
    }

    return recommendations;
  }

  async getCompleteAnalysis() {
    const [stats, platformAnalysis, valueAnalysis, timelineData, recommendations] = await Promise.all([
      this.getCollectionStats(),
      this.getPlatformAnalysis(),
      this.getValueAnalysis(),
      this.getTimelineData(),
      this.generateRecommendations()
    ]);

    return {
      stats,
      platformAnalysis,
      valueAnalysis,
      timelineData,
      recommendations
    };
  }
}

module.exports = CollectionAnalysisService;