# Documentación - Sistema de Precios PAL España

Este directorio contiene la documentación completa para implementar un sistema automatizado de actualización de precios de videojuegos para el mercado español PAL.

## 📋 Documentos Disponibles

### [📊 Análisis de Base de Datos de Precios](./price-database-analysis.md)
**Análisis exhaustivo de alternativas para poblar la base de datos de precios**

- Evaluación de APIs comerciales (eBay, IGDB, PriceCharting)  
- Análisis de sitios de scraping españoles (Wallapop, Milanuncios)
- Recomendaciones de implementación híbrida
- Estimación de costes y cronograma
- Estructura de datos propuesta

### [🔌 Guía de Integración APIs](./api-integration-guide.md)
**Implementación completa de servicios de APIs y scraping**

- eBay Finding API con filtrado por región España
- IGDB integration para metadata de juegos
- Wallapop scraper con anti-detection
- Sistema de agregación de precios multi-fuente
- Rate limiting y error handling
- Ejemplos de código completos

### [🤖 Mejores Prácticas de Scraping](./scraping-best-practices.md)
**Estrategias avanzadas para web scraping seguro y eficiente**

- Anti-detection con Puppeteer Stealth
- Rotación de proxies y headers realistas
- Rate limiting inteligente por dominio
- Validación y limpieza de datos
- Sistema de monitorización y métricas
- Configuración Docker para scraping

### [🚀 Plan de Migración de Datos](./data-migration-plan.md)
**Roadmap completo para implementación del sistema**

- Migración de JSON a PostgreSQL
- Sistema de actualización inteligente con prioridades
- Scheduler automatizado con cron jobs
- API de consulta optimizada con cache
- Sistema de alertas y monitorización
- Cronograma de 8 semanas

## 🎯 Resumen de la Solución Recomendada

### Enfoque Híbrido
1. **eBay Finding API** - Datos base estructurados con filtro España
2. **Wallapop Scraping** - Precios actuales del mercado español
3. **IGDB API** - Metadata completa de juegos

### Arquitectura del Sistema
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   eBay API      │    │  Wallapop       │    │   IGDB API      │
│   (Precios)     │    │  (Scraping)     │    │  (Metadata)     │
└─────────┬───────┘    └─────────┬───────┘    └─────────┬───────┘
          │                      │                      │
          └──────────────────────┼──────────────────────┘
                                 │
                    ┌─────────────▼───────────────┐
                    │  Price Aggregation Service  │
                    │  - Rate limiting            │
                    │  - Data validation          │
                    │  - Confidence scoring       │
                    └─────────────┬───────────────┘
                                  │
                    ┌─────────────▼───────────────┐
                    │     PostgreSQL Database     │
                    │  - market_prices_v2         │
                    │  - price_history_detailed   │
                    │  - Automated updates        │
                    └─────────────┬───────────────┘
                                  │
                    ┌─────────────▼───────────────┐
                    │      Game Collection        │
                    │        Web App              │
                    └─────────────────────────────┘
```

## 📈 Resultados Esperados

### Cobertura de Datos
- **500-1000 juegos** con precios actualizados
- **70%+ confianza** para el 80% de los registros  
- **Datos frescos** (< 7 días) para juegos populares
- **Múltiples fuentes** para validación cruzada

### Automatización
- **Updates automáticos** cada 2-6 horas según prioridad
- **Rate limiting** inteligente para evitar bloqueos
- **Alertas** automáticas para anomalías de precios
- **Limpieza** automática de datos antiguos

### Costes Operativos
- **€20-90/mes** según volumen de requests
- **Infraestructura mínima** - compatible con Raspberry Pi
- **Escalabilidad** horizontal con Docker

## 🛠️ Quick Start

### 1. Preparar Environment
```bash
# Instalar dependencias
npm install axios cheerio puppeteer rate-limiter-flexible node-cache

# Configurar variables
cp .env.example .env
# Editar: EBAY_APP_ID, IGDB_CLIENT_ID, etc.
```

### 2. Migrar Datos Actuales
```bash
# Ejecutar migración desde JSON a PostgreSQL
node src/scripts/migrate-existing-prices.js
```

### 3. Probar Sistema
```bash
# Test individual
node -e "
const PriceAggregationService = require('./src/services/PriceAggregationService');
const service = new PriceAggregationService();
service.aggregatePrices('Super Mario Odyssey', 'Nintendo Switch')
  .then(console.log);
"

# Batch update
node src/scripts/price-scheduler.js
```

## 📞 Soporte

Esta documentación cubre todos los aspectos técnicos necesarios para implementar el sistema completo. Para dudas específicas sobre:

- **APIs**: Consultar [api-integration-guide.md](./api-integration-guide.md)
- **Scraping**: Ver [scraping-best-practices.md](./scraping-best-practices.md)  
- **Base de Datos**: Revisar [data-migration-plan.md](./data-migration-plan.md)
- **Análisis General**: Leer [price-database-analysis.md](./price-database-analysis.md)

---

**Última actualización**: Enero 2025  
**Estado**: Documentación completa - Lista para implementación