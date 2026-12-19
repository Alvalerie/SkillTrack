import { Router, Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import {
  authenticate,
  authorizeRoles,
} from '../middleware/auth.middleware';

const router = Router();

// Validation rules for creating a course.
const createCourseSchema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().trim().min(10),
  category: z.string().trim().min(2).max(80),
  level: z.enum(['Beginner', 'Intermediate', 'Advanced']).default('Beginner'),
  duration: z.number().int().min(0).default(0),
  published: z.boolean().default(false),
});

// Validation rules for updating a course.
const updateCourseSchema = createCourseSchema.partial();

// GET /api/courses
// Retrieve all published courses.
router.get('/', async (_req: Request, res: Response) => {
  try {
    const courses = await prisma.course.findMany({
      where: { published: true },
      orderBy: { createdAt: 'desc' },
    });

    return res.status(200).json({
      success: true,
      count: courses.length,
      data: courses,
    });
  } catch (error) {
    console.error('Fetch courses error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve courses',
    });
  }
});

// GET /api/courses/:id
// Retrieve a single published course.
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const courseId = req.params.id;
    if (typeof courseId !== 'string' || !courseId.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Invalid course ID',
      });
    }

    const course = await prisma.course.findFirst({
      where: {
        id: courseId,
        published: true,
      },
    });

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found',
      });
    }

    return res.status(200).json({
      success: true,
      data: course,
    });
  } catch (error) {
    console.error('Fetch course error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to retrieve course',
    });
  }
});

// POST /api/courses
// Only instructors and administrators can create courses.
router.post(
  '/',
  authenticate,
  authorizeRoles('INSTRUCTOR', 'ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const result = createCourseSchema.safeParse(req.body);

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: 'Invalid course details',
          errors: result.error.flatten(),
        });
      }

      const course = await prisma.course.create({
        data: result.data,
      });

      return res.status(201).json({
        success: true,
        message: 'Course created successfully',
        data: course,
      });
    } catch (error) {
      console.error('Create course error:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to create course',
      });
    }
  },
);

// PATCH /api/courses/:id
// Only instructors and administrators can update courses.
router.patch(
  '/:id',
  authenticate,
  authorizeRoles('INSTRUCTOR', 'ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const result = updateCourseSchema.safeParse(req.body);

      if (!result.success || Object.keys(result.data ?? {}).length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Provide valid course details to update',
          errors: result.success ? undefined : result.error.flatten(),
        });
      }

      const courseId = req.params.id;
      if (typeof courseId !== 'string' || !courseId.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Invalid course ID',
        });
      }

      const course = await prisma.course.update({
        where: { id: courseId },
        data: result.data,
      });

      return res.status(200).json({
        success: true,
        message: 'Course updated successfully',
        data: course,
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2025'
      ) {
        return res.status(404).json({
          success: false,
          message: 'Course not found',
        });
      }

      console.error('Update course error:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to update course',
      });
    }
  },
);

// DELETE /api/courses/:id
// Only administrators can delete courses.
router.delete(
  '/:id',
  authenticate,
  authorizeRoles('ADMIN'),
  async (req: Request, res: Response) => {
    try {
      const courseId = req.params.id;
      if (typeof courseId !== 'string' || !courseId.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Invalid course ID',
        });
      }

      await prisma.course.delete({
        where: { id: courseId },
      });

      return res.status(200).json({
        success: true,
        message: 'Course deleted successfully',
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2025'
      ) {
        return res.status(404).json({
          success: false,
          message: 'Course not found',
        });
      }

      console.error('Delete course error:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to delete course',
      });
    }
  },
);

export default router;
