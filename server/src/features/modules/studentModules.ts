import pool from "../../database/db.ts";
import type { Response, Request } from "express";
import { sendError, handleDatabaseError } from "../../lib/httpErrors.ts";
import { minCorrectAnswers } from "../exam-threshold/threshold.ts";

// Vue étudiant : « Mes modules ».
// Les modules des classes de l'étudiant, avec les leçons de chaque module.
// Les leçons se débloquent dans l'ordre : pour ouvrir une leçon, il faut avoir validé toutes celles d'avant
// (marquées terminées, et leur QCM réussi s'il y en a un), et que sa date de début soit arrivée.
// C'est le serveur qui vérifie (403 sinon).

export function currentUserId(res: Response): string {
    return res.locals.session.user.id;
}

// Vérifie que la leçon existe et que l'étudiant y a accès :
// le module de la leçon doit être attribué à une de ses classes.
// Envoie l'erreur (404 / 403) et renvoie null sinon, la leçon sinon.
export async function findStudentLesson(res: Response, lessonId: unknown, studentId: string) {
    const lesson = await pool.query(
        `SELECT l.lesson_id, l.lesson_title, l.lesson_content, l.module_id, m.module_title
         FROM lessons l
         JOIN module m ON m.module_id = l.module_id
         WHERE l.lesson_id = $1`,
        [lessonId]
    );
    const row = lesson.rows[0];
    if (!row) {
        sendError(res, 404, "Cette leçon est introuvable.");
        return null;
    }

    const access = await pool.query(
        `SELECT 1
         FROM module_class mc
         JOIN users_class uc ON uc.class_id = mc.class_id
         WHERE mc.module_id = $1 AND uc.user_id = $2`,
        [row.module_id, studentId]
    );
    if (access.rows.length === 0) {
        sendError(res, 403, "Cette leçon ne fait pas partie de vos modules.");
        return null;
    }
    return row;
}

type LessonRow = { lesson_id: number, module_id: number };

// L'état de chaque leçon pour un étudiant : terminée ? a un QCM ? QCM réussi ou raté ? date d'ouverture ? débloquée ?
// lessons : les leçons triées par module, puis dans l'ordre du module (lesson_id).
// Une leçon est validée si elle est terminée et que son QCM (s'il y en a un) est réussi.
// Une leçon est débloquée si sa date de début est arrivée et que toutes les leçons d'avant dans son module sont validées.
async function lessonStates(studentId: string, lessons: LessonRow[]) {
    const lessonIds = lessons.map((l) => l.lesson_id);

    // 1. Les leçons terminées par l'étudiant
    const progression = await pool.query(
        `SELECT lesson_id FROM lesson_progression WHERE user_id = $1 AND lesson_id = ANY($2)`,
        [studentId, lessonIds]
    );
    const completedIds = progression.rows.map((p) => p.lesson_id);

    // 2. Les leçons qui ont un QCM
    const exams = await pool.query(
        `SELECT lesson_id FROM exams WHERE lesson_id = ANY($1)`,
        [lessonIds]
    );
    const examLessonIds = exams.rows.map((e) => e.lesson_id);

    // 3. Les leçons dont l'étudiant a réussi le QCM : au moins une note >= au seuil
    const passed = await pool.query(
        `SELECT DISTINCT e.lesson_id
         FROM result_exam r
         JOIN exams e ON e.exam_id = r.exam_id
         WHERE r.user_id = $1 AND e.lesson_id = ANY($2) AND r.result >= e.threshold`,
        [studentId, lessonIds]
    );
    const passedLessonIds = passed.rows.map((p) => p.lesson_id);

    // 4. Les leçons dont l'étudiant a déjà passé le QCM au moins une fois (réussi ou non)
    const tried = await pool.query(
        `SELECT DISTINCT e.lesson_id
         FROM result_exam r
         JOIN exams e ON e.exam_id = r.exam_id
         WHERE r.user_id = $1 AND e.lesson_id = ANY($2)`,
        [studentId, lessonIds]
    );
    const triedLessonIds = tried.rows.map((t) => t.lesson_id);

    // 5. Les dates de début de ces leçons, dans chaque classe de l'étudiant qui a le module.
    //    Une ligne par leçon et par classe. available_from = null : pas de date pour cette classe.
    //    ORDER BY : pour chaque leçon, la date la plus proche vient en premier.
    const dates = await pool.query(
        `SELECT l.lesson_id,
                to_char(d.date_available, 'YYYY-MM-DD') AS available_from,
                d.date_available <= now() AS started
         FROM lessons l
         JOIN module_class mc ON mc.module_id = l.module_id
         JOIN users_class uc ON uc.class_id = mc.class_id
         LEFT JOIN date_available d ON d.class_id = mc.class_id AND d.lesson_id = l.lesson_id
         WHERE uc.user_id = $1 AND l.lesson_id = ANY($2)
         ORDER BY d.date_available`,
        [studentId, lessonIds]
    );

    // La date d'ouverture d'une leçon, ou null si elle est déjà ouverte.
    // Elle est ouverte si une des classes de l'étudiant n'a pas de date, ou si sa date est passée.
    function openingDate(lessonId: number): string | null {
        const lessonDates = dates.rows.filter((d) => d.lesson_id === lessonId);
        if (lessonDates.some((d) => d.available_from === null || d.started)) return null;
        return lessonDates[0]?.available_from ?? null;
    }

    // 6. On parcourt les leçons dans l'ordre
    const states = [];
    let currentModuleId: number | null = null;
    let previousValidated = true;   // toutes les leçons d'avant (dans le module) sont-elles validées ?
    for (const lesson of lessons) {
        // Nouveau module : sa première leçon est toujours débloquée
        if (lesson.module_id !== currentModuleId) {
            currentModuleId = lesson.module_id;
            previousValidated = true;
        }

        const completed = completedIds.includes(lesson.lesson_id);
        const hasExam = examLessonIds.includes(lesson.lesson_id);
        const examPassed = passedLessonIds.includes(lesson.lesson_id);
        const availableFrom = openingDate(lesson.lesson_id);
        // QCM raté : passé au moins une fois, mais pas encore réussi
        const examFailed = triedLessonIds.includes(lesson.lesson_id) && !examPassed;

        states.push({
            lesson_id: lesson.lesson_id,
            completed,
            has_exam: hasExam,
            exam_passed: examPassed,
            exam_failed: examFailed,
            available_from: availableFrom,   // "2026-12-12" si la leçon n'est pas encore ouverte, sinon null
            unlocked: previousValidated && availableFrom === null,
        });

        // La leçon suivante n'est débloquée que si celle-ci est validée
        const validated = completed && (!hasExam || examPassed);
        previousValidated = previousValidated && validated;
    }
    return states;
}

// Comme findStudentLesson, et vérifie en plus que la leçon est débloquée.
// Envoie l'erreur (404 / 403) et renvoie null sinon, la leçon avec son état sinon.
export async function findUnlockedLesson(res: Response, lessonId: unknown, studentId: string) {
    const lesson = await findStudentLesson(res, lessonId, studentId);
    if (!lesson) return null;

    const moduleLessons = await pool.query(
        `SELECT lesson_id, module_id FROM lessons WHERE module_id = $1 ORDER BY lesson_id`,
        [lesson.module_id]
    );
    const states = await lessonStates(studentId, moduleLessons.rows);
    const state = states.find((s) => s.lesson_id === lesson.lesson_id);

    if (!state) {
        sendError(res, 403, "Cette leçon est verrouillée : terminez les leçons précédentes et réussissez leurs QCM.");
        return null;
    }
    if (state.available_from) {
        // "2026-12-12" → "12/12/2026" pour le message
        sendError(res, 403, `Cette leçon sera disponible le ${state.available_from.split("-").reverse().join("/")}.`);
        return null;
    }
    if (!state.unlocked) {
        sendError(res, 403, "Cette leçon est verrouillée : terminez les leçons précédentes et réussissez leurs QCM.");
        return null;
    }
    return { ...lesson, ...state };
}

// Résumé d'une leçon : le début de son contenu, sans les balises HTML (pour l'aperçu)
function lessonSummary(content: string | null): string | null {
    if (!content) return null;
    const text = content
        .replace(/<[^>]*>/g, " ")   // 1. les balises <...> deviennent des espaces
        .replace(/\s+/g, " ")       // 2. plusieurs espaces deviennent un seul
        .trim();                    // 3. pas d'espace au début ni à la fin
    return text.slice(0, 160);      // 4. les 160 premiers caractères
}

//POV Student

// Les modules des classes de l'étudiant, avec les leçons de chaque module
export async function getListModuleStudent(req: Request, res: Response) {
    const studentId = currentUserId(res);

    try {
        // 1. Les classes de l'étudiant
        const classes = await pool.query(
            `SELECT class_id FROM users_class WHERE user_id = $1`,
            [studentId]
        );
        const classIds = classes.rows.map((c) => c.class_id);

        // 2. Les modules de ces classes
        //    DISTINCT : un module attribué à deux classes de l'étudiant n'apparaît qu'une fois
        const modules = await pool.query(
            `SELECT DISTINCT m.module_id, m.module_title, m.description
             FROM module_class mc
             JOIN module m ON m.module_id = mc.module_id
             WHERE mc.class_id = ANY($1)
             ORDER BY m.module_title`,
            [classIds]
        );
        const moduleIds = modules.rows.map((m) => m.module_id);

        // 3. Les leçons de ces modules, triées par module puis dans l'ordre du module
        const lessons = await pool.query(
            `SELECT lesson_id, lesson_title, lesson_content, module_id
             FROM lessons
             WHERE module_id = ANY($1)
             ORDER BY module_id, lesson_id`,
            [moduleIds]
        );

        // 4. L'état de chaque leçon : terminée, QCM, QCM réussi, date d'ouverture, débloquée
        const states = await lessonStates(studentId, lessons.rows);

        // 5. On range chaque leçon dans son module
        const datas = modules.rows.map((m) => ({
            ...m,
            lessons: lessons.rows
                .filter((l) => l.module_id === m.module_id)
                .map((l) => ({
                    lesson_id: l.lesson_id,
                    lesson_title: l.lesson_title,
                    module_id: l.module_id,
                    summary: lessonSummary(l.lesson_content),
                    ...states.find((s) => s.lesson_id === l.lesson_id),
                })),
        }));

        res.status(200).json({ datas });
    } catch (e) {
        handleDatabaseError(res, e, { default: "Impossible de récupérer vos modules." });
    }
}

// Une leçon à lire, avec sa place dans le module (leçon précédente et suivante)
export async function getStudentLesson(req: Request, res: Response) {
    const studentId = currentUserId(res);

    try {
        const lesson = await findUnlockedLesson(res, req.params.id, studentId);
        if (!lesson) return;

        // Les leçons du module, dans l'ordre, pour savoir laquelle vient avant et après
        const siblings = await pool.query(
            `SELECT lesson_id, lesson_title, module_id FROM lessons WHERE module_id = $1 ORDER BY lesson_id`,
            [lesson.module_id]
        );
        const index = siblings.rows.findIndex((l) => l.lesson_id === lesson.lesson_id);

        // La leçon suivante, avec sa date d'ouverture (null si elle est déjà ouverte)
        let next = null;
        const nextRow = siblings.rows[index + 1];
        if (nextRow) {
            const states = await lessonStates(studentId, siblings.rows);
            const nextState = states.find((s) => s.lesson_id === nextRow.lesson_id);
            next = {
                lesson_id: nextRow.lesson_id,
                lesson_title: nextRow.lesson_title,
                available_from: nextState?.available_from ?? null,
            };
        }

        // Le QCM de la leçon, s'il y en a un : seulement son titre, son nombre de questions et son seuil.
        // Les questions et les réponses ne sont pas envoyées ici.
        const exam = await pool.query(
            `SELECT exam_id, exam_title, threshold FROM exams WHERE lesson_id = $1`,
            [lesson.lesson_id]
        );
        let examInfo = null;
        if (exam.rows[0]) {
            const questions = await pool.query(
                `SELECT count(*)::int AS n FROM mcq_questions WHERE exam_id = $1`,
                [exam.rows[0].exam_id]
            );
            const questionCount = questions.rows[0].n;
            examInfo = {
                exam_title: exam.rows[0].exam_title,
                question_count: questionCount,
                threshold: exam.rows[0].threshold,
                min_correct: minCorrectAnswers(exam.rows[0].threshold, questionCount),   // ex : 7 bonnes réponses sur 10
            };
        }

        res.status(200).json({
            datas: {
                ...lesson,
                position: index + 1,
                total: siblings.rows.length,
                previous: siblings.rows[index - 1] ?? null,
                next,
                exam: examInfo,
            }
        });
    } catch (e) {
        handleDatabaseError(res, e, { default: "Impossible d'afficher cette leçon." });
    }
}

// L'étudiant marque la leçon comme terminée (table lesson_progression)
export async function lessonCompletion(req: Request, res: Response) {
    const studentId = currentUserId(res);

    try {
        const lesson = await findUnlockedLesson(res, req.params.id, studentId);
        if (!lesson) return;

        // ON CONFLICT DO NOTHING : si la leçon est déjà terminée, on ne fait rien (pas d'erreur)
        await pool.query(
            `INSERT INTO lesson_progression (user_id, lesson_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [studentId, lesson.lesson_id]
        );
        res.status(201).json({ message: `Leçon « ${lesson.lesson_title} » terminée. Bravo !` });
    } catch (e) {
        handleDatabaseError(res, e, { default: "Impossible d'enregistrer votre progression." });
    }
}
