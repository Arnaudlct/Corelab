import pool from "../../database/db.ts";
import type { Response, Request } from "express";
import { sendError, handleDatabaseError } from "../../lib/httpErrors.ts";

// Résultats des étudiants d'une classe dans un module, côté prof : pour voir qui a besoin d'aide.
// Pour chaque étudiant :
//   - average : la moyenne de ses meilleures notes aux QCM du module qu'il a déjà passés (null s'il n'en a passé aucun) ;
//   - failed_attempts : le nombre de tentatives sous le seuil de réussite ;
//   - validated_lessons : le nombre de leçons validées (terminées, et QCM réussi s'il y en a un).
// Tri : d'abord les étudiants qui n'ont encore passé aucun QCM, puis la moyenne la plus basse en premier.
//
// Fichier TEMPORAIRE, à part pour ne pas créer de conflits avec les autres branches.

function currentUserId(res: Response): string {
    return res.locals.session.user.id;
}

// Vérifie que la classe appartient au prof connecté et que le module est attribué à cette classe.
// Envoie l'erreur (404 / 403) et renvoie null sinon, le module sinon.
async function findClassModule(res: Response, classId: unknown, moduleId: unknown) {
    const myClass = await pool.query(
        `SELECT class_id, created_by FROM class WHERE class_id = $1`,
        [classId]
    );
    if (!myClass.rows[0]) {
        sendError(res, 404, "Cette classe est introuvable.");
        return null;
    }
    if (myClass.rows[0].created_by !== currentUserId(res)) {
        sendError(res, 403, "Cette classe appartient à un autre professeur.");
        return null;
    }

    const module = await pool.query(
        `SELECT m.module_id, m.module_title
         FROM module_class mc
         JOIN module m ON m.module_id = mc.module_id
         WHERE mc.class_id = $1 AND mc.module_id = $2`,
        [myClass.rows[0].class_id, moduleId]
    );
    if (!module.rows[0]) {
        sendError(res, 404, "Ce module n'est pas attribué à cette classe.");
        return null;
    }
    return module.rows[0];
}

//POV Teacher

export async function getClassModuleResults(req: Request, res: Response) {
    try {
        const module = await findClassModule(res, req.params.classId, req.params.moduleId);
        if (!module) return;

        // 1. Les étudiants de la classe
        const students = await pool.query(
            `SELECT u.id, u.name, u.email
             FROM users_class uc
             JOIN "user" u ON u.id = uc.user_id
             WHERE uc.class_id = $1 AND u.role = 'student'
             ORDER BY u.name`,
            [req.params.classId]
        );
        const studentIds = students.rows.map((s) => s.id);

        // 2. Les leçons du module
        const lessons = await pool.query(
            `SELECT lesson_id FROM lessons WHERE module_id = $1`,
            [module.module_id]
        );
        const lessonIds = lessons.rows.map((l) => l.lesson_id);

        // 3. Les QCM de ces leçons, avec leur seuil de réussite
        const exams = await pool.query(
            `SELECT exam_id, lesson_id, threshold FROM exams WHERE lesson_id = ANY($1)`,
            [lessonIds]
        );
        const examIds = exams.rows.map((e) => e.exam_id);

        // 4. Les leçons terminées par ces étudiants
        const progression = await pool.query(
            `SELECT user_id, lesson_id FROM lesson_progression WHERE user_id = ANY($1) AND lesson_id = ANY($2)`,
            [studentIds, lessonIds]
        );

        // 5. Toutes les tentatives de ces étudiants à ces QCM
        const results = await pool.query(
            `SELECT user_id, exam_id, result FROM result_exam WHERE user_id = ANY($1) AND exam_id = ANY($2)`,
            [studentIds, examIds]
        );

        // 6. Les chiffres de chaque étudiant
        const datas = students.rows.map((student) => {
            const studentResults = results.rows.filter((r) => r.user_id === student.id);

            // La meilleure note de l'étudiant à chaque QCM qu'il a passé
            const bestScores = [];
            for (const exam of exams.rows) {
                const scores = studentResults.filter((r) => r.exam_id === exam.exam_id).map((r) => r.result);
                if (scores.length > 0) {
                    bestScores.push(Math.max(...scores));
                }
            }
            let average = null;
            if (bestScores.length > 0) {
                const total = bestScores.reduce((sum, score) => sum + score, 0);
                average = Math.round(total / bestScores.length);
            }

            // Les tentatives ratées : la note est sous le seuil de son QCM
            const failedAttempts = studentResults.filter((r) => {
                const exam = exams.rows.find((e) => e.exam_id === r.exam_id);
                return exam && r.result < exam.threshold;
            }).length;

            // Les leçons validées : terminées, et QCM réussi s'il y en a un
            const validatedLessons = lessonIds.filter((lessonId) => {
                const completed = progression.rows.some((p) => p.user_id === student.id && p.lesson_id === lessonId);
                const exam = exams.rows.find((e) => e.lesson_id === lessonId);
                if (!exam) return completed;
                const passed = studentResults.some((r) => r.exam_id === exam.exam_id && r.result >= exam.threshold);
                return completed && passed;
            }).length;

            return {
                id: student.id,
                name: student.name,
                email: student.email,
                average,
                failed_attempts: failedAttempts,
                validated_lessons: validatedLessons,
            };
        });

        // 7. Ceux qui ont besoin d'aide en premier : aucun QCM passé, puis la moyenne la plus basse
        datas.sort((a, b) => {
            if (a.average === null && b.average === null) return 0;
            if (a.average === null) return -1;
            if (b.average === null) return 1;
            return a.average - b.average;
        });

        res.status(200).json({
            datas: {
                module_title: module.module_title,
                lesson_count: lessonIds.length,
                exam_count: examIds.length,
                students: datas,
            }
        });
    } catch (e) {
        handleDatabaseError(res, e, { default: "Impossible de récupérer les résultats de la classe." });
    }
}
