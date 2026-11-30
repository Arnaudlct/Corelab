import pool from "../../database/db.ts";
import type { Response, Request } from "express";
import { sendError, handleDatabaseError } from "../../lib/httpErrors.ts";

// Modifier le seuil de réussite du QCM d'une leçon, côté prof.
// Le seuil est modifiable à tout moment, même si des étudiants ont déjà passé le QCM :
// leurs notes restent les mêmes, mais « réussi » est toujours calculé avec le seuil actuel (note >= seuil).
//   - seuil baissé : des étudiants qui avaient raté réussissent, la leçon suivante se débloque ;
//   - seuil monté : ceux qui ne l'atteignent plus doivent repasser le QCM, la leçon suivante se reverrouille.
//
// Fichier TEMPORAIRE, à part pour ne pas créer de conflits avec les autres branches.

function currentUserId(res: Response): string {
    return res.locals.session.user.id;
}

// Le QCM de la leçon, si la leçon existe, appartient au prof connecté et a un QCM.
// Envoie l'erreur (404 / 403) et renvoie null sinon, le QCM sinon.
async function findOwnedExam(res: Response, lessonId: unknown) {
    const lesson = await pool.query(
        `SELECT l.lesson_id, l.lesson_title, m.created_by
         FROM lessons l
         JOIN module m ON m.module_id = l.module_id
         WHERE l.lesson_id = $1`,
        [lessonId]
    );
    if (!lesson.rows[0]) {
        sendError(res, 404, "Cette leçon est introuvable.");
        return null;
    }
    if (lesson.rows[0].created_by !== currentUserId(res)) {
        sendError(res, 403, "Cette leçon appartient au module d'un autre professeur.");
        return null;
    }

    const exam = await pool.query(
        `SELECT exam_id, exam_title, threshold FROM exams WHERE lesson_id = $1`,
        [lesson.rows[0].lesson_id]
    );
    if (!exam.rows[0]) {
        sendError(res, 404, "Cette leçon n'a pas de QCM.");
        return null;
    }
    return { ...exam.rows[0], lesson_title: lesson.rows[0].lesson_title };
}

//POV Teacher

// Le seuil actuel du QCM, et combien d'étudiants l'ont déjà passé (pour prévenir le prof)
export async function getExamThreshold(req: Request, res: Response) {
    try {
        const exam = await findOwnedExam(res, req.params.id);
        if (!exam) return;

        // DISTINCT user_id : un étudiant qui a fait 3 tentatives compte une seule fois
        const students = await pool.query(
            `SELECT count(DISTINCT user_id)::int AS n FROM result_exam WHERE exam_id = $1`,
            [exam.exam_id]
        );

        res.status(200).json({
            datas: {
                lesson_title: exam.lesson_title,
                exam_title: exam.exam_title,
                threshold: exam.threshold,
                student_count: students.rows[0].n,
            }
        });
    } catch (e) {
        handleDatabaseError(res, e, { default: "Impossible d'afficher le seuil de ce QCM." });
    }
}

// Changer le seuil : body { threshold: 60 } (un entier de 0 à 100)
export async function updateExamThreshold(req: Request, res: Response) {
    const value = String(req.body?.threshold ?? "").trim();
    if (!/^\d+$/.test(value) || Number(value) > 100) {
        return sendError(res, 400, "Le seuil de réussite doit être un entier de 0 à 100.", "threshold");
    }
    const threshold = Number(value);

    try {
        const exam = await findOwnedExam(res, req.params.id);
        if (!exam) return;

        await pool.query(`UPDATE exams SET threshold = $1 WHERE exam_id = $2`, [threshold, exam.exam_id]);
        res.status(200).json({ message: `Le seuil de réussite du QCM « ${exam.exam_title} » est maintenant de ${threshold} %.` });
    } catch (e) {
        handleDatabaseError(res, e, { default: "Le seuil de réussite n'a pas pu être modifié." });
    }
}
