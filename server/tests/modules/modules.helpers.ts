// Fonctions utilisées par les tests du dossier modules/ (modules côté prof et vue étudiant)
import request from "supertest";
import { pool, appWithSession } from "../common.ts";
import routeStudentModules from "../../src/features/modules/studentModules.route.ts";

/* ----- Modules côté prof (modules.test.ts, avec les vrais comptes Better Auth) ----- */

// L'id d'un utilisateur à partir de son email
export async function userId(email: string): Promise<string> {
    const result = await pool.query('SELECT id FROM "user" WHERE email = $1', [email]);
    return result.rows[0].id;
}

// Module créé directement en base au nom d'un utilisateur (identifié par son email)
export async function insertModuleFor(email: string, title: string): Promise<number> {
    const result = await pool.query(
        'INSERT INTO module (module_title, created_by) VALUES ($1, $2) RETURNING module_id',
        [title, await userId(email)]
    );
    return result.rows[0].module_id;
}

/* ----- Vue étudiant (studentModules.test.ts, avec la fausse session) ----- */

// Les routes de la vue étudiant, avec la fausse session (loginAs)
export function studentModulesApi() {
    return request(appWithSession(['/api/student/modules', routeStudentModules]));
}

export const myModulesRequest = () =>
    studentModulesApi().get('/api/student/modules/list');

export const readLessonRequest = (lessonId: unknown) =>
    studentModulesApi().get(`/api/student/modules/lesson/${lessonId}`);

export const completeLessonRequest = (lessonId: unknown) =>
    studentModulesApi().post(`/api/student/modules/lesson/${lessonId}/complete`);

// Un QCM sur une leçon (seuil 70 %), avec une question, renvoie son id
export async function insertExam(lessonId: number): Promise<number> {
    const exam = await pool.query(
        `INSERT INTO exams (exam_title, threshold, lesson_id) VALUES ('QCM', 70, $1) RETURNING exam_id`,
        [lessonId]
    );
    await pool.query(`INSERT INTO mcq_questions (exam_id, question_descr) VALUES ($1, 'Question ?')`, [exam.rows[0].exam_id]);
    return exam.rows[0].exam_id;
}

// Une note d'un étudiant à un QCM
export async function insertResult(examId: number, studentId: string, result: number) {
    await pool.query(`INSERT INTO result_exam (result, exam_id, user_id) VALUES ($1, $2, $3)`, [result, examId, studentId]);
}

// Une leçon marquée comme terminée par un étudiant
export async function insertProgression(studentId: string, lessonId: number) {
    await pool.query('INSERT INTO lesson_progression (user_id, lesson_id) VALUES ($1, $2)', [studentId, lessonId]);
}

// La date de début d'une leçon pour une classe ("2026-12-12")
export async function insertStartDate(classId: number, lessonId: number, date: string) {
    await pool.query(`INSERT INTO date_available (class_id, lesson_id, date_available) VALUES ($1, $2, $3)`, [classId, lessonId, date]);
}
