import express, {type Express,type NextFunction, type Request, type Response} from 'express';
import { toNodeHandler } from 'better-auth/node';
import {auth} from './src/lib/auth.ts';
import cors from 'cors';
import requireAuth from './src/middlewares/requireAuth.middlewares.ts';
import requireRole from './src/middlewares/requireRole.middlewares.ts';
import routeStudentManagement from './src/features/users/studentManagement.routes.ts';
import routeTeacherManagement from './src/features/users/teacherManagement.route.ts';
import routeClassManagement from './src/features/class/classManagement.route.ts';
import routeExamImport from './src/features/exam-import/examImport.route.ts';
import modulesRouter from './src/features/modules/modules.routes.ts';
import routeStudentModules from './src/features/modules/studentModules.route.ts';
import routeLessonManagement from './src/features/lessons/lessonManagement.route.ts';
import routeLessonDates from './src/features/lesson-dates/lessonDates.route.ts';
import routeThresholdUpdate from './src/features/exam-threshold/thresholdUpdate.route.ts';
import routeClassResults from './src/features/class-results/classResults.route.ts';

let corsOptions = {
    origin: 'http://localhost:5173',
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
}
const app: Express = express();

app.use(express.json())
app.use((cors(corsOptions)));
app.all("/api/auth/*splat", toNodeHandler(auth));
app.use("/api/students", requireAuth, requireRole(["teacher"]), routeStudentManagement);
app.use("/api/teachers", requireAuth, requireRole(["admin"]), routeTeacherManagement);
app.use("/api/class/Management", requireAuth, routeClassManagement);
app.use('/api/modules', modulesRouter);
app.use('/api/student/modules', requireAuth, routeStudentModules);
app.use('/api/exam-import', requireAuth, routeExamImport);
app.use('/api/lessons', requireAuth, routeLessonManagement);
app.use('/api/lesson-dates', requireAuth, routeLessonDates);   // temporaire
app.use('/api/exam-threshold', requireAuth, routeThresholdUpdate);   // temporaire
app.use('/api/class-results', requireAuth, routeClassResults);   // temporaire
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ message: 'Erreur interne du serveur', error: 'Erreur interne du serveur' });
});

export default app;