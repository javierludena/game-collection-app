-- Game Collection Database Schema
-- PostgreSQL 12+

-- Crear base de datos
CREATE DATABASE game_collection;

-- Conectar a la base de datos
\c game_collection;

-- Extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Tabla de plataformas
CREATE TABLE platforms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    manufacturer VARCHAR(50) NOT NULL,
    release_year INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de categorías
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de regiones
CREATE TABLE regions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(50) NOT NULL UNIQUE,
    code VARCHAR(10) NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de desarrolladores
CREATE TABLE developers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de publishers
CREATE TABLE publishers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla principal de ítems de la colección
CREATE TABLE collection_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(255) NOT NULL,
    platform_id UUID NOT NULL REFERENCES platforms(id),
    category_id UUID NOT NULL REFERENCES categories(id),
    region_id UUID NOT NULL REFERENCES regions(id),
    publisher_id UUID REFERENCES publishers(id),
    developer_id UUID REFERENCES developers(id),
    release_type VARCHAR(50) DEFAULT 'Official',
    ownership_condition VARCHAR(20) NOT NULL CHECK (ownership_condition IN ('CIB', 'New', 'Loose', 'Loose+', 'M+B', 'Boxed')),
    acquisition_date DATE,
    estimated_value DECIMAL(10,2),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de precios de mercado
CREATE TABLE market_prices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(255) NOT NULL,
    platform_id UUID NOT NULL REFERENCES platforms(id),
    region_id UUID NOT NULL REFERENCES regions(id),
    cib_price DECIMAL(10,2),
    loose_price DECIMAL(10,2),
    new_price DECIMAL(10,2),
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(title, platform_id, region_id)
);

-- Índices para optimizar consultas
CREATE INDEX idx_collection_items_platform ON collection_items(platform_id);
CREATE INDEX idx_collection_items_category ON collection_items(category_id);
CREATE INDEX idx_collection_items_acquisition_date ON collection_items(acquisition_date);
CREATE INDEX idx_collection_items_title ON collection_items USING gin(to_tsvector('english', title));
CREATE INDEX idx_market_prices_title_platform ON market_prices(title, platform_id);

-- Trigger para actualizar updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_collection_items_updated_at 
    BEFORE UPDATE ON collection_items 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insertar datos iniciales
INSERT INTO categories (name) VALUES 
    ('Games'),
    ('Systems'), 
    ('Controllers'),
    ('Game Accessories');

INSERT INTO regions (name, code) VALUES 
    ('PAL España', 'PAL'),
    ('NTSC USA', 'NTSC'),
    ('NTSC-J', 'NTSC-J'),
    ('Multi-Region', 'MULTI');

-- Insertar plataformas principales
INSERT INTO platforms (name, manufacturer, release_year) VALUES 
    ('Sony PlayStation', 'Sony', 1994),
    ('Sony PlayStation 2', 'Sony', 2000),
    ('Nintendo GameCube', 'Nintendo', 2001),
    ('Nintendo 64', 'Nintendo', 1996),
    ('Nintendo Switch', 'Nintendo', 2017),
    ('Nintendo 3DS', 'Nintendo', 2011),
    ('Nintendo DS', 'Nintendo', 2004),
    ('Nintendo Game Boy Advance', 'Nintendo', 2001),
    ('Nintendo Game Boy', 'Nintendo', 1989),
    ('Nintendo Game Boy Color', 'Nintendo', 1998),
    ('Nintendo Wii', 'Nintendo', 2006),
    ('Microsoft Xbox 360', 'Microsoft', 2005),
    ('Sony PSP', 'Sony', 2004),
    ('PC', 'Various', NULL),
    ('Nintendo Switch 2', 'Nintendo', 2025);

-- Vista para análisis por plataforma
CREATE VIEW platform_analysis AS
SELECT 
    p.name as platform_name,
    p.manufacturer,
    COUNT(ci.id) as total_items,
    COUNT(CASE WHEN c.name = 'Games' THEN 1 END) as games_count,
    COUNT(CASE WHEN c.name = 'Game Accessories' OR c.name = 'Controllers' THEN 1 END) as accessories_count,
    COUNT(CASE WHEN ci.ownership_condition IN ('CIB', 'New') AND c.name = 'Games' THEN 1 END) as cib_games,
    COALESCE(
        ROUND(
            (COUNT(CASE WHEN ci.ownership_condition IN ('CIB', 'New') AND c.name = 'Games' THEN 1 END)::DECIMAL / 
            NULLIF(COUNT(CASE WHEN c.name = 'Games' THEN 1 END), 0)) * 100, 0
        ), 0
    ) as cib_percentage,
    SUM(COALESCE(ci.estimated_value, 0)) as total_value
FROM platforms p
LEFT JOIN collection_items ci ON p.id = ci.platform_id
LEFT JOIN categories c ON ci.category_id = c.id
GROUP BY p.id, p.name, p.manufacturer
ORDER BY games_count DESC;

-- Vista para análisis temporal
CREATE VIEW acquisition_timeline AS
SELECT 
    DATE_TRUNC('month', acquisition_date) as month,
    COUNT(*) as items_acquired,
    SUM(COALESCE(estimated_value, 0)) as month_value
FROM collection_items
WHERE acquisition_date IS NOT NULL
GROUP BY DATE_TRUNC('month', acquisition_date)
ORDER BY month;