import express from 'express';
import requireRole from '../../middlewares/requireRole.middlewares.ts';
import { getListLessonModule, lessonImportation, getLesson, getLessonExam, updateLesson, deleteLesson } from './lessonManagement.ts';

const routeLessonManagement = express.Router();

//POV Teacher
routeLessonManagement.get('/module/:id', requireRole(["teacher"]), getListLessonModule);
routeLessonManagement.post('/module/:id', requireRole(["teacher"]), lessonImportation);
routeLessonManagement.get('/:id', requireRole(["teacher"]), getLesson);
routeLessonManagement.get('/:id/exam', requireRole(["teacher"]), getLessonExam);
routeLessonManagement.put('/:id', requireRole(["teacher"]), updateLesson);
routeLessonManagement.delete('/:id', requireRole(["teacher"]), deleteLesson);

export default routeLessonManagement;
