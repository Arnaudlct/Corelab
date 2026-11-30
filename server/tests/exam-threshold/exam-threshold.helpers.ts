// Fonctions utilisées par les tests du dossier exam-threshold/ (passer le QCM d'une leçon, côté étudiant)
import request from "supertest";
import { pool, appWithSession } from "../common.ts";
import routeStudentModules from "../../src/features/modules/studentModules.route.ts";

// Les routes de la vue étudiant, avec la fausse session (loginAs)
export function studentApi() {
    return request(appWithSession(['/api/student/modules', routeStudentModules]));
}

export const getExamRequest = (lessonId: unknown) =>
    studentApi().get(`/api/student/modules/lesson/${lessonId}/exam`);

export const submitExamRequest = (lessonId: unknown, body: object) =>
    studentApi().post(`/api/student/modules/lesson/${lessonId}/exam`).send(body);

export const readLessonRequest = (lessonId: unknown) =>
    studentApi().get(`/api/student/modules/lesson/${lessonId}`);

// Un QCM d'une question, seuil 50 % : A est la bonne réponse, B la mauvaise.
// Renvoie les ids dont les tests ont besoin pour répondre.
export async function insertExamWithChoices(lessonId: number) {
    const exam = await pool.query(
        `INSERT INTO exams (exam_title, threshold, lesson_id) VALUES ('QCM', 50, $1) RETURNING exam_id`,
        [lessonId]
    );
    const question = await pool.query(
        `INSERT INTO mcq_questions (exam_id, question_descr) VALUES ($1, 'Question ?') RETURNING question_id`,
        [exam.rows[0].exam_id]
    );
    const questionId = question.rows[0].question_id;

    const good = await pool.query(
        `INSERT INTO mcq_choices (question_id, choice, choice_descr, is_correct) VALUES ($1, 'A', 'Oui', true) RETURNING choice_id`,
        [questionId]
    );
    const bad = await pool.query(
        `INSERT INTO mcq_choices (question_id, choice, choice_descr, is_correct) VALUES ($1, 'B', 'Non', false) RETURNING choice_id`,
        [questionId]
    );
    return { questionId, goodChoiceId: good.rows[0].choice_id, badChoiceId: bad.rows[0].choice_id };
}

// Une leçon marquée comme terminée par un étudiant
export async function insertProgression(studentId: string, lessonId: number) {
    await pool.query('INSERT INTO lesson_progression (user_id, lesson_id) VALUES ($1, $2)', [studentId, lessonId]);
}
