// Fonctions utilisées par les tests du dossier class-results/ (résultats des étudiants d'une classe, côté prof)
import request from "supertest";
import { pool, appWithSession } from "../common.ts";
import routeClassResults from "../../src/features/class-results/classResults.route.ts";

// Les résultats d'une classe dans un module, avec la fausse session (loginAs)
export const classResultsRequest = (classId: unknown, moduleId: unknown) =>
    request(appWithSession(['/api/class-results', routeClassResults])).get(`/api/class-results/class/${classId}/module/${moduleId}`);

// Un QCM sur une leçon (seuil 50 %), renvoie son id
export async function insertExam(lessonId: number): Promise<number> {
    const exam = await pool.query(
        `INSERT INTO exams (exam_title, threshold, lesson_id) VALUES ('QCM', 50, $1) RETURNING exam_id`,
        [lessonId]
    );
    return exam.rows[0].exam_id;
}

// Une note d'un étudiant à un QCM
export async function insertResult(examId: number, studentId: string, result: number) {
    await pool.query(`INSERT INTO result_exam (result, exam_id, user_id) VALUES ($1, $2, $3)`, [result, examId, studentId]);
}
