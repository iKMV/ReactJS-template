import express from 'express';
import { z } from 'zod';
import sql from 'mssql';
import { query } from '../utils/db.js';
import UserAccessController from '../controllers/UserAccessController.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = express.Router();

// Schema for query validation
const querySchema = z.object({
  page: z.string().regex(/^\d+$/).default('1').transform(Number),
  limit: z.string().regex(/^\d+$/).default('10').transform(Number),
  search: z.string().optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
  sortBy: z.string().optional(),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

/**
 * GET /api/users
 * Get paginated list of users with filtering and sorting
 */
router.get('/levels', requireAuth, UserAccessController.getUserLevels);

router.get('/ad-users', requireAuth, UserAccessController.getAdUsers);

router.get('/', async (req, res) => {
  try {

    // Validate and parse query parameters
    const { page = 1, limit = 10, search, status, sortBy = 'full_name', sortOrder = 'asc' } = querySchema.parse(req.query);
    const offset = (page - 1) * limit;
    
    // Build the base query
    let queryStr = `
      SELECT 
        id, 
        full_name, 
        user_level_name, 
        viber_number,
        email_address,
        is_active,
        COUNT(*) OVER() as total_count
      FROM ${process.env.USERS_TABLE || 'vw_users_access'}
      WHERE is_deleted = 0
    `;
    
    const params = [];
    
    // Add search condition
    if (search) {
      queryStr += ` AND (full_name LIKE @search OR user_level_name LIKE @search OR viber_number LIKE @search OR email_address LIKE @search)`;
      params.push({ name: 'search', type: sql.NVarChar, value: `%${search}%` });
    }
    
    // Add status filter
    if (status) {
      const isActive = status === 'Active' ? 0 : 1;
      queryStr += ` AND is_active = @isActive`;
      params.push({ name: 'isActive', type: sql.Bit, value: isActive });
    }
    
    // Add sorting
    const validSortColumns = ['full_name', 'user_level_name','viber_number', 'email_address' ];
    const validSortOrder = ['asc', 'desc'];
    
    // Default sort by full_name if no valid sort column is provided
    const sortColumn = validSortColumns.includes(sortBy) ? sortBy : 'full_name';
    const sortDirection = validSortOrder.includes(sortOrder.toLowerCase()) ? sortOrder.toUpperCase() : 'ASC';
    
    // Handle special case for status since it's stored as is_active in the database
    if (sortColumn === 'is_active') {
      queryStr += ` ORDER BY is_active ${sortDirection === 'ASC' ? 'DESC' : 'ASC'}`;
    } else {
      queryStr += ` ORDER BY ${sortColumn} ${sortDirection}`;
    }
    
    // Add pagination
    queryStr += ` OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY`;
    
    // Execute the query
    const result = await query(queryStr, params);
    
    // Extract total count from the first row (if any)
    const totalItems = result.length > 0 ? parseInt(result[0].total_count) : 0;
    const totalPages = Math.ceil(totalItems / limit);
    
    // Map the result to include status text and remove total_count
    const users = result.map(({ total_count, is_active, ...user }) => ({
      ...user,
      status: is_active ? 'Inactive' : 'Active'
    }));
    
    // Send response
    res.json({
      success: true,
      data: users,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });
    
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(400).json({
      success: false,
      error: 'Failed to fetch users',
      details: error.errors || error.message,
    });
  }
});

router.post('/', requireAuth, UserAccessController.createUser);

router.put('/:id', requireAuth, UserAccessController.updateUser);

export const usersRouter = router;