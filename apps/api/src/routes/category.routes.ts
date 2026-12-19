import { Router, Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';

import {
  authenticate,
  authorizeRoles,
} from '../middleware/auth.middleware';

const router = Router();

// ==========================================
// VALIDATION SCHEMAS
// ==========================================

const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),

  description: z.string().trim().max(1000)
    .nullable().optional(),

  icon: z.string().trim().min(1).max(50)
    .nullable().optional(),

  color: z.string().regex(/^#[0-9a-fA-F]{6}$/)
    .nullable().optional(),
}).strict();

const updateCategorySchema = createCategorySchema.partial();

// ==========================================
// PRISMA ERROR HELPER
// ==========================================

function hasErrorCode(error: unknown, code: string) {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === code
  );
}

// ==========================================
// GET /api/categories
// Retrieve all categories.
// Public endpoint.
// ==========================================

router.get('/', async (_req, res) => {
  try {
    const categories = await prisma.category.findMany({
      orderBy: {
        name: 'asc',
      },
      include: {
        _count: {
          select: {
            courses: {
              where: {
                published: true,
              },
            },
          },
        },
      },
    });

    return res.status(200).json({
      success: true,
      count: categories.length,
      data: categories,
    });
  } catch (error) {
    console.error('Error fetching categories:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve categories',
    });
  }
});

// ==========================================
// GET /api/categories/:id
// Retrieve a category and its courses.
// Public endpoint.
// ==========================================

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const categoryId = req.params.id;

    if (typeof categoryId !== 'string' || !categoryId.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Invalid category ID',
      });
    }

    const category = await prisma.category.findUnique({
      where: {
        id: categoryId,
      },
      include: {
        courses: {
          where: {
            published: true,
          },
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: category,
    });
  } catch (error) {
    console.error('Error fetching category:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve category',
    });
  }
});

// ==========================================
// POST /api/categories
// Create a new category.
// Administrator only.
// ==========================================

router.post(
  '/',
  authenticate,
  authorizeRoles('ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const result = createCategorySchema.safeParse(req.body);

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category details',
          errors: result.error.flatten(),
        });
      }

      const category = await prisma.category.create({
        data: result.data,
      });

      return res.status(201).json({
        success: true,
        message: 'Category created successfully',
        data: category,
      });
    } catch (error) {
      if (hasErrorCode(error, 'P2002')) {
        return res.status(409).json({
          success: false,
          message: 'A category with this name already exists',
        });
      }

      console.error('Create category error:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to create category',
      });
    }
  },
);

// ==========================================
// PATCH /api/categories/:id
// Update an existing category.
// Administrator only.
// ==========================================

router.patch(
  '/:id',
  authenticate,
  authorizeRoles('ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const categoryId = req.params.id;

      if (typeof categoryId !== 'string' || !categoryId.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category ID',
        });
      }

      const result = updateCategorySchema.safeParse(req.body);

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category details',
          errors: result.error.flatten(),
        });
      }

      if (Object.keys(result.data).length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Provide category details to update',
        });
      }

      const category = await prisma.category.update({
        where: {
          id: categoryId,
        },
        data: result.data,
      });

      return res.status(200).json({
        success: true,
        message: 'Category updated successfully',
        data: category,
      });
    } catch (error) {
      if (hasErrorCode(error, 'P2025')) {
        return res.status(404).json({
          success: false,
          message: 'Category not found',
        });
      }

      if (hasErrorCode(error, 'P2002')) {
        return res.status(409).json({
          success: false,
          message: 'A category with this name already exists',
        });
      }

      console.error('Update category error:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to update category',
      });
    }
  },
);

// ==========================================
// DELETE /api/categories/:id
// Delete an unused category.
// Administrator only.
// ==========================================

router.delete(
  '/:id',
  authenticate,
  authorizeRoles('ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const categoryId = req.params.id;

      if (typeof categoryId !== 'string' || !categoryId.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category ID',
        });
      }

      // Only delete categories without associated courses.
      const result = await prisma.category.deleteMany({
        where: {
          id: categoryId,
          courses: {
            none: {},
          },
        },
      });

      if (result.count === 0) {
        const category = await prisma.category.findUnique({
          where: {
            id: categoryId,
          },
        });

        if (!category) {
          return res.status(404).json({
            success: false,
            message: 'Category not found',
          });
        }

        return res.status(409).json({
          success: false,
          message:
            'Cannot delete a category that contains courses. Reassign its courses first.',
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Category deleted successfully',
      });
    } catch (error) {
      console.error('Delete category error:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to delete category',
      });
    }
  },
);

export default router;