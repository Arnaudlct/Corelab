// Fonctions utilisées par thresholdUpdate.test.ts (modifier le seuil de réussite d'un QCM, côté prof)
import request from "supertest";
import { pool, appWithSession } from "../common.ts";
import routeThresholdUpdate from "../../src/features/exam-threshold/thresholdUpdate.route.ts";

// Les routes du seuil, avec la fausse session (loginAs)
export function thresholdApi() {
    return request(appWithSession(['/api/exam-threshold', routeThresholdUpdate]));
}

export const getThresholdRequest = (lessonId: unknown) =>
    thresholdApi().get(`/api/exam-threshold/lesson/${lessonId}`);

export const updateThresholdRequest = (lessonId: unknown, body: object) =>
    thresholdApi().put(`/api/exam-threshold/lesson/${lessonId}`).send(body);

// Un QCM sur une leçon (seuil 70 %), renvoie son id
export async function insertExam(lessonId: number): Promise<number> {
    const exam = await pool.query(
        `INSERT INTO exams (exam_title, threshold, lesson_id) VALUES ('QCM', 70, $1) RETURNING exam_id`,
        [lessonId]
    );
    return exam.rows[0].exam_id;
}

// La note d'un étudiant à un examen
export async function insertResult(examId: number, studentId: string, result: number) {
    await pool.query(`INSERT INTO result_exam (result, exam_id, user_id) VALUES ($1, $2, $3)`, [result, examId, studentId]);
}
