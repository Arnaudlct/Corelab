import pool from "../../database/db.ts";
import type { Response, Request } from "express";
import { sendError, handleDatabaseError } from "../../lib/httpErrors.ts";
import { currentUserId, findUnlockedLesson } from "../modules/studentModules.ts";
import { scorePercent, isPassed, minCorrectAnswers } from "./threshold.ts";

// Vue étudiant : passer le QCM d'une leçon.
// Règles (vérifiées ici, par le serveur) :
//   - la leçon doit être débloquée et marquée comme terminée ;
//   - nombre d'essais illimité, mais une fois le QCM réussi, l'étudiant ne peut plus le repasser ;
//   - c'est le serveur qui corrige : le front n'envoie que les choix cochés, jamais la note.

// Vérifie que l'étudiant peut passer le QCM de la leçon.
// Envoie l'erreur (403 / 404 / 409) et renvoie null sinon, l'examen sinon.
async function findExamToPass(res: Response, lessonId: unknown, studentId: string) {
    const lesson = await findUnlockedLesson(res, lessonId, studentId);
    if (!lesson) return null;

    if (!lesson.completed) {
        sendError(res, 403, "Terminez la leçon avant de passer son QCM.");
        return null;
    }

    const exam = await pool.query(
        `SELECT exam_id, exam_title, threshold FROM exams WHERE lesson_id = $1`,
        [lesson.lesson_id]
    );
    if (!exam.rows[0]) {
        sendError(res, 404, "Cette leçon n'a pas de QCM.");
        return null;
    }
    if (lesson.exam_passed) {
        sendError(res, 409, "Vous avez déjà réussi ce QCM.");
        return null;
    }
    return exam.rows[0];
}

// Les questions d'un examen, et tous leurs choix (avec is_correct, pour corriger).
// Attention : is_correct ne doit jamais être envoyé à l'étudiant.
async function examQuestions(examId: number) {
    const questions = await pool.query(
        `SELECT question_id, question_descr FROM mcq_questions WHERE exam_id = $1 ORDER BY question_id`,
        [examId]
    );
    const choices = await pool.query(
        `SELECT c.choice_id, c.question_id, c.choice, c.choice_descr, c.is_correct
         FROM mcq_choices c
         JOIN mcq_questions q ON q.question_id = c.question_id
         WHERE q.exam_id = $1
         ORDER BY c.choice`,
        [examId]
    );
    return { questions: questions.rows, choices: choices.rows };
}

// Le QCM à passer : les questions et leurs choix, sans dire lesquels sont bons
export async function getStudentExam(req: Request, res: Response) {
    const studentId = currentUserId(res);

    try {
        const exam = await findExamToPass(res, req.params.id, studentId);
        if (!exam) return;

        const { questions, choices } = await examQuestions(exam.exam_id);

        res.status(200).json({
            datas: {
                exam_title: exam.exam_title,
                threshold: exam.threshold,
                min_correct: minCorrectAnswers(exam.threshold, questions.length),
                questions: questions.map((q) => ({
                    question_id: q.question_id,
                    question: q.question_descr,
                    // Pas de is_correct ici : l'étudiant ne doit pas voir les bonnes réponses
                    choices: choices
                        .filter((c) => c.question_id === q.question_id)
                        .map((c) => ({ choice_id: c.choice_id, letter: c.choice, text: c.choice_descr })),
                })),
            }
        });
    } catch (e) {
        handleDatabaseError(res, e, { default: "Impossible d'afficher ce QCM." });
    }
}

// L'étudiant envoie ses réponses : le serveur corrige, enregistre la note et dit si c'est réussi.
// body : { answers: { "12": [45, 46], "13": [50] } } → pour chaque question (son id), les choix cochés (leurs ids)
export async function submitStudentExam(req: Request, res: Response) {
    const studentId = currentUserId(res);
    const answers = req.body?.answers ?? {};

    try {
        const exam = await findExamToPass(res, req.params.id, studentId);
        if (!exam) return;

        const { questions, choices } = await examQuestions(exam.exam_id);
        if (questions.length === 0) {
            return sendError(res, 404, "Ce QCM n'a pas encore de questions.");
        }

        // Correction : une question est juste si les choix cochés sont exactement les bonnes réponses
        let correctCount = 0;
        for (const question of questions) {
            const selected = answers[question.question_id];
            if (!Array.isArray(selected) || selected.length === 0) {
                return sendError(res, 400, "Répondez à toutes les questions avant de valider.", "answers");
            }

            // On compare les deux listes d'ids, triées : [45, 46] et [45, 46]
            const selectedIds = selected.map(Number).sort();
            const correctIds = choices
                .filter((c) => c.question_id === question.question_id && c.is_correct)
                .map((c) => c.choice_id)
                .sort();
            if (selectedIds.join(",") === correctIds.join(",")) {
                correctCount++;
            }
        }

        // La note en %, arrondie vers le bas, comparée au seuil du QCM
        const score = scorePercent(correctCount, questions.length);
        const passed = isPassed(score, exam.threshold);

        // Chaque tentative est gardée
        await pool.query(
            `INSERT INTO result_exam (result, exam_id, user_id) VALUES ($1, $2, $3)`,
            [score, exam.exam_id, studentId]
        );

        const message = passed
            ? `QCM réussi avec ${score} % ! La leçon suivante est débloquée.`
            : `QCM non réussi : ${score} %, il faut ${exam.threshold} %. Relisez la leçon et réessayez.`;

        res.status(201).json({
            message,
            datas: {
                score,
                threshold: exam.threshold,
                passed,
                correct_count: correctCount,
                question_count: questions.length,
            }
        });
    } catch (e) {
        handleDatabaseError(res, e, { default: "Votre QCM n'a pas pu être enregistré." });
    }
}
