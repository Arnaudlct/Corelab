import express from 'express';
import requireRole from '../../middlewares/requireRole.middlewares.ts';
import { createClassLessonDate, updateClassLessonDate, deleteClassLessonDate } from './lessonDates.ts';

// Routes des dates de début des leçons, par classe (voir lessonDates.ts)
const routeLessonDates = express.Router();

//POV Teacher
routeLessonDates.post('/class/:classId/lesson/:lessonId', requireRole(["teacher"]), createClassLessonDate);
routeLessonDates.put('/class/:classId/lesson/:lessonId', requireRole(["teacher"]), updateClassLessonDate);
routeLessonDates.delete('/class/:classId/lesson/:lessonId', requireRole(["teacher"]), deleteClassLessonDate);

export default routeLessonDates;
