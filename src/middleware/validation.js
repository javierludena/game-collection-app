const { body, param, query } = require('express-validator');

const validateCreateItem = [
  body('title')
    .notEmpty()
    .withMessage('Title is required')
    .isLength({ min: 1, max: 255 })
    .withMessage('Title must be between 1 and 255 characters'),
  
  body('platformId')
    .notEmpty()
    .withMessage('Platform ID is required')
    .isUUID()
    .withMessage('Platform ID must be a valid UUID'),
  
  body('categoryId')
    .notEmpty()
    .withMessage('Category ID is required')
    .isUUID()
    .withMessage('Category ID must be a valid UUID'),
  
  body('regionId')
    .notEmpty()
    .withMessage('Region ID is required')
    .isUUID()
    .withMessage('Region ID must be a valid UUID'),
  
  body('publisherId')
    .optional()
    .isUUID()
    .withMessage('Publisher ID must be a valid UUID'),
  
  body('developerId')
    .optional()
    .isUUID()
    .withMessage('Developer ID must be a valid UUID'),
  
  body('releaseType')
    .optional()
    .isLength({ max: 50 })
    .withMessage('Release type must be less than 50 characters'),
  
  body('ownershipCondition')
    .notEmpty()
    .withMessage('Ownership condition is required')
    .isIn(['CIB', 'New', 'Loose', 'Loose+', 'M+B', 'Boxed'])
    .withMessage('Invalid ownership condition'),
  
  body('acquisitionDate')
    .optional()
    .isISO8601()
    .withMessage('Acquisition date must be a valid date'),
  
  body('estimatedValue')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Estimated value must be a positive number'),
  
  body('notes')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Notes must be less than 1000 characters')
];

const validateUpdateItem = [
  param('id')
    .isUUID()
    .withMessage('Item ID must be a valid UUID'),
  
  body('title')
    .optional()
    .isLength({ min: 1, max: 255 })
    .withMessage('Title must be between 1 and 255 characters'),
  
  body('platformId')
    .optional()
    .isUUID()
    .withMessage('Platform ID must be a valid UUID'),
  
  body('categoryId')
    .optional()
    .isUUID()
    .withMessage('Category ID must be a valid UUID'),
  
  body('regionId')
    .optional()
    .isUUID()
    .withMessage('Region ID must be a valid UUID'),
  
  body('publisherId')
    .optional()
    .isUUID()
    .withMessage('Publisher ID must be a valid UUID'),
  
  body('developerId')
    .optional()
    .isUUID()
    .withMessage('Developer ID must be a valid UUID'),
  
  body('releaseType')
    .optional()
    .isLength({ max: 50 })
    .withMessage('Release type must be less than 50 characters'),
  
  body('ownershipCondition')
    .optional()
    .isIn(['CIB', 'New', 'Loose', 'Loose+', 'M+B', 'Boxed'])
    .withMessage('Invalid ownership condition'),
  
  body('acquisitionDate')
    .optional()
    .isISO8601()
    .withMessage('Acquisition date must be a valid date'),
  
  body('estimatedValue')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Estimated value must be a positive number'),
  
  body('notes')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Notes must be less than 1000 characters')
];

const validateItemId = [
  param('id')
    .isUUID()
    .withMessage('Item ID must be a valid UUID')
];

const validatePlatformId = [
  param('platformId')
    .isUUID()
    .withMessage('Platform ID must be a valid UUID')
];

const validateSearchQuery = [
  query('q')
    .notEmpty()
    .withMessage('Search query is required')
    .isLength({ min: 1, max: 100 })
    .withMessage('Search query must be between 1 and 100 characters')
];

const validatePaginationQuery = [
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  
  query('offset')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Offset must be a non-negative integer'),
  
  query('sort')
    .optional()
    .isIn(['title', 'platform_name', 'category_name', 'acquisition_date', 'estimated_value', 'created_at'])
    .withMessage('Invalid sort field'),
  
  query('order')
    .optional()
    .isIn(['ASC', 'DESC'])
    .withMessage('Order must be ASC or DESC')
];

module.exports = {
  validateCreateItem,
  validateUpdateItem,
  validateItemId,
  validatePlatformId,
  validateSearchQuery,
  validatePaginationQuery
};