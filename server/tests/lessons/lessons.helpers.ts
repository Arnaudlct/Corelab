// Fonctions utilisées par les tests du dossier lessons/ (gestion des leçons côté prof)
import request from "supertest";
import { pool, appWithSession } from "../common.ts";
import routeLessonManagement from "../../src/features/lessons/lessonManagement.route.ts";

// Les routes des leçons, avec la fausse session (loginAs)
export function lessonsApi() {
    return request(appWithSession(['/api/lessons', routeLessonManagement]));
}

export const listLessonsRequest = (moduleId: unknown) =>
    lessonsApi().get(`/api/lessons/module/${moduleId}`);

export const importLessonRequest = (moduleId: unknown, body: object) =>
    lessonsApi().post(`/api/lessons/module/${moduleId}`).send(body);

export const getLessonRequest = (lessonId: unknown) =>
    lessonsApi().get(`/api/lessons/${lessonId}`);

export const getLessonExamRequest = (lessonId: unknown) =>
    lessonsApi().get(`/api/lessons/${lessonId}/exam`);

export const updateLessonRequest = (lessonId: unknown, body: object) =>
    lessonsApi().put(`/api/lessons/${lessonId}`).send(body);

export const deleteLessonRequest = (lessonId: unknown) =>
    lessonsApi().delete(`/api/lessons/${lessonId}`);

// Un examen d'une leçon, avec une question, renvoie son id
export async function insertExam(lessonId: number): Promise<number> {
    const exam = await pool.query(
        `INSERT INTO exams (exam_title, threshold, lesson_id) VALUES ('QCM', 50, $1) RETURNING exam_id`,
        [lessonId]
    );
    await pool.query(`INSERT INTO mcq_questions (exam_id, question_descr) VALUES ($1, 'Question ?')`, [exam.rows[0].exam_id]);
    return exam.rows[0].exam_id;
}

// Les choix d'une question : chaque choix est [lettre, texte, bonne réponse ?]
export async function insertChoices(examId: number, choices: [string, string, boolean][]) {
    const question = await pool.query(`SELECT question_id FROM mcq_questions WHERE exam_id = $1`, [examId]);
    for (const [letter, text, correct] of choices) {
        await pool.query(
            `INSERT INTO mcq_choices (question_id, choice, choice_descr, is_correct) VALUES ($1, $2, $3, $4)`,
            [question.rows[0].question_id, letter, text, correct]
        );
    }
}

// La note d'un étudiant à un examen
export async function insertResult(examId: number, studentId: string) {
    await pool.query(`INSERT INTO result_exam (result, exam_id, user_id) VALUES (80, $1, $2)`, [examId, studentId]);
}
