# Análisis Base de Datos de Precios PAL España

## Resumen Ejecutivo

Este documento analiza las alternativas disponibles para poblar la base de datos de precios del mercado español PAL, evaluando viabilidad técnica, coste y calidad de datos.

## Estado Actual

La aplicación utiliza actualmente un archivo estático `data/market_prices.json` con ~100 juegos. Se requiere expansión masiva para obtener datos representativos del mercado español.

## Alternativas Identificadas

### 1. APIs Comerciales

#### PriceCharting.com API
- **Pros**: Datos estructurados, histórico de precios, cobertura internacional
- **Contras**: Coste por request, sesgo hacia mercado US
- **Implementación**: REST API, límite 1000 requests/mes gratis
- **Relevancia PAL ESP**: Media - requiere filtrado geográfico

#### IGDB API (Twitch)
- **Pros**: Base de datos completa, metadata rica, gratuito
- **Contras**: No incluye precios directos, requiere cruzar con otras fuentes
- **Implementación**: GraphQL, 4 requests/segundo
- **Relevancia PAL ESP**: Alta para metadata, baja para precios

#### Giant Bomb API
- **Pros**: Datos curados, API estable
- **Contras**: Precios limitados, enfoque US
- **Implementación**: REST, requiere API key gratuita
- **Relevancia PAL ESP**: Baja

### 2. Web Scraping España

#### Wallapop
- **Pros**: Mercado español real, precios actuales, volumen alto
- **Contras**: Anti-bot, estructura cambiante, datos no estructurados
- **Implementación**: Puppeteer/Playwright, proxies rotativos
- **Relevancia PAL ESP**: Muy alta - mercado de segunda mano español

#### Milanuncios
- **Pros**: Clasificados españoles, datos históricos
- **Contras**: UX compleja, detección anti-scraping
- **Implementación**: Request con headers/cookies simulados
- **Relevancia PAL ESP**: Alta

#### eBay.es (filtrado España)
- **Pros**: API oficial disponible, datos estructurados
- **Contras**: Coste por request después del límite
- **Implementación**: eBay Finding API + filtro location
- **Relevancia PAL ESP**: Alta

#### TodoConsolas.com
- **Pros**: Especializada en retro/segunda mano, precios competitivos, amplio catálogo español
- **Contras**: Volumen menor que mercados generales
- **Implementación**: Scraping HTTP con Cheerio, URLs estructuradas
- **Relevancia PAL ESP**: Muy alta - mercado retro español

#### Game.es / MediaMarkt
- **Pros**: Precios retail oficiales, disponibilidad actual
- **Contras**: Solo juegos nuevos, no retro
- **Implementación**: Scraping simple, URLs predecibles
- **Relevancia PAL ESP**: Media - solo mercado nuevo

### 3. Fuentes Colaborativas

#### MobyGames Price Database
- **Pros**: Datos históricos, comunidad activa
- **Contras**: Cobertura irregular por región
- **Implementación**: Web scraping o API no oficial
- **Relevancia PAL ESP**: Media

#### Bases de Datos Retro Españolas
- **Pros**: Especializadas en mercado español
- **Contras**: Volumen limitado, mantenimiento manual
- **Implementación**: Scraping específico por sitio
- **Relevancia PAL ESP**: Alta pero limitada

## Recomendaciones de Implementación

### Fase 1: Híbrido Multi-fuente
1. **eBay Finding API** para datos base estructurados
2. **Wallapop scraping** para precios mercado español actual
3. **TodoConsolas scraping** para mercado retro especializado
4. Cruzado de datos para validación

### Fase 2: Expansión Completa
1. Integrar IGDB para metadata completa
2. Añadir Milanuncios para ampliar cobertura
3. Game.es para precios retail nuevos
4. Sistema de validación cruzada inteligente

### Fase 3: Automatización
1. Scraping programado diario/semanal
2. Sistema de alertas para cambios de precio
3. Machine learning para detección de outliers

## Estructura de Datos Propuesta

```json
{
  "game_id": "unique_identifier",
  "title": "Nombre del Juego",
  "platform": "Nintendo Switch",
  "region": "PAL ESP",
  "prices": {
    "cib": {
      "current": 45.99,
      "currency": "EUR",
      "last_updated": "2025-01-15",
      "sources": ["wallapop", "ebay"],
      "sample_size": 15
    },
    "loose": {
      "current": 32.99,
      "currency": "EUR", 
      "last_updated": "2025-01-15",
      "sources": ["wallapop"],
      "sample_size": 8
    }
  },
  "metadata": {
    "release_date": "2020-03-20",
    "publisher": "Nintendo",
    "genre": ["Action", "Adventure"]
  }
}
```

## Consideraciones Técnicas

### Rate Limiting
- APIs: Respetar límites documentados
- Scraping: Delays aleatorios 1-5 segundos
- Proxies rotativos para volumen alto

### Detección Anti-Bot
- Headers realistas (User-Agent, Accept, etc.)
- Cookies y sesiones persistentes  
- Captcha solving services si necesario

### Calidad de Datos
- Validación de precios (outliers, rangos)
- Múltiples fuentes para confirmación
- Sistema de confianza por fuente

### Almacenamiento
- PostgreSQL para producción
- Índices en title, platform, region
- Histórico de precios para tendencias

## Cronograma Estimado

- **Semana 1-2**: Setup eBay API + estructura base
- **Semana 3-4**: Implementar Wallapop scraper
- **Semana 5-6**: Sistema de validación y limpieza
- **Semana 7-8**: Automatización y monitoreo

## Presupuesto Estimado

- eBay API: €0-50/mes (según volumen)
- Proxies rotativos: €20-40/mes
- Tiempo desarrollo: 40-60 horas
- **Total mensual**: €20-90/mes operativo

## Riesgos y Mitigaciones

1. **Cambios en sitios web**: Monitoreo automático + alertas
2. **Bloqueo IP**: Pool de proxies rotativos
3. **Calidad datos**: Validación multi-fuente
4. **Coste escalamiento**: Límites por request + cache inteligente
