import { Router, Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../prisma';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

// Validate enrollment details.
const enrollmentSchema = z.object({
  courseId: z.string().trim().min(1),
});

// Validate learning progress.
const progressSchema = z.object({
  progressPercent: z.number().int().min(0).max(100),
});

// POST /api/enrollments
// Enroll an authenticated user in a published course.
router.post(
  '/',
  authenticate,
  async (req: Request, res: Response) => {
    try {
      const result = enrollmentSchema.safeParse(req.body);

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: 'Invalid enrollment details',
          errors: result.error.flatten(),
        });
      }

      const userId = res.locals.user.id;
      const { courseId } = result.data;

      // Check if the course exists and is published.
      const course = await prisma.course.findFirst({
        where: {
          id: courseId,
          published: true,
        },
      });

      if (!course) {
        return res.status(404).json({
          success: false,
          message: 'Course not found or unavailable',
        });
      }

      // Check if the user is already enrolled.
      const existingEnrollment =
        await prisma.enrollment.findFirst({
          where: {
            userId,
            courseId,
          },
        });

      if (existingEnrollment) {
        return res.status(409).json({
          success: false,
          message: 'You are already enrolled in this course',
        });
      }

      // Create a new enrollment.
      const enrollment = await prisma.enrollment.create({
        data: {
          userId,
          courseId,
          progressPercent: 0,
          completed: false,
        },
        include: {
          course: true,
        },
      });

      return res.status(201).json({
        success: true,
        message: 'Course enrollment successful',
        data: enrollment,
      });

    } catch (error) {
      // Handle duplicate enrollment requests.
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        return res.status(409).json({
          success: false,
          message: 'You are already enrolled in this course',
        });
      }

      console.error('Enrollment error:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to enroll in course',
      });
    }
  },
);
// GET /api/enrollments/me
// Retrieve the authenticated user's enrolled courses.
router.get(
  '/me',
  authenticate,
  async (_req: Request, res: Response) => {
    try {
      const userId = res.locals.user.id;

      const enrollments = await prisma.enrollment.findMany({
        where: {
          userId,
        },
        include: {
          course: true,
        },
        orderBy: {
          enrolledAt: 'desc',
        },
      });

      return res.status(200).json({
        success: true,
        count: enrollments.length,
        data: enrollments,
      });
    } catch (error) {
      console.error('Fetch enrollments error:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to retrieve enrolled courses',
      });
    }
  },
);

// PATCH /api/enrollments/:id/progress
// Update learning progress for an authenticated user.
router.patch(
  '/:id/progress',
  authenticate,
  async (req: Request, res: Response) => {
    try {
      const result = progressSchema.safeParse(req.body);

      if (!result.success) {
        return res.status(400).json({
          success: false,
          message: 'Invalid learning progress',
          errors: result.error.flatten(),
        });
      }

      const userId = res.locals.user.id;
      const enrollmentId = req.params.id;
      if (typeof enrollmentId !== 'string' || !enrollmentId.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Invalid enrollment ID',
        });
      }

      const { progressPercent } = result.data;

      // Update only an enrollment belonging to this user.
      const enrollment = await prisma.enrollment.update({
        where: {
          id: enrollmentId,
          userId,
        },
        data: {
          progressPercent,
          completed: progressPercent === 100,
        },
        include: {
          course: true,
        },
      });

      return res.status(200).json({
        success: true,
        message: 'Learning progress updated successfully',
        data: enrollment,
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
          message: 'Enrollment not found',
        });
      }

      console.error('Update progress error:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to update learning progress',
      });
    }
  },
);

// DELETE /api/enrollments/:id
// Withdraw from an enrolled course.
router.delete(
  '/:id',
  authenticate,
  async (req: Request, res: Response) => {
    try {
      const userId = res.locals.user.id;
      const enrollmentId = req.params.id;
      if (typeof enrollmentId !== 'string' || !enrollmentId.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Invalid enrollment ID',
        });
      }


      // Delete only the user's own enrollment.
      await prisma.enrollment.delete({
        where: {
          id: enrollmentId,
          userId,
        },
      });

      return res.status(200).json({
        success: true,
        message: 'Successfully withdrawn from course',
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
          message: 'Enrollment not found',
        });
      }

      console.error('Withdrawal error:', error);

      return res.status(500).json({
        success: false,
        message: 'Unable to withdraw from course',
      });
    }
  },
);

export default router;
