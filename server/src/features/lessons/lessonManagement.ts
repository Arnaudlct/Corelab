import pool from "../../database/db.ts";
import type { Response, Request } from "express";
import { sendError, handleDatabaseError } from "../../lib/httpErrors.ts";
import { cleanHtml, extractTitle } from "./lessons.sanitize.ts";

// Gestion des leçons d'un module, côté prof : lister, voir une leçon et son QCM, importer une page HTML,
// modifier (titre et contenu), supprimer.
// Import : le front lit le fichier .html du prof et envoie son texte en JSON (pas de fichier envoyé).
// Le serveur nettoie le HTML (cleanHtml, sanitize-html) avant de l'enregistrer : la base ne contient jamais de <script>.

const MAX_TITLE_LENGTH = 200; // lessons.lesson_title est un varchar(200)

// Résumé d'une leçon : le début de son contenu, sans les balises HTML (pour la liste)
function lessonSummary(content: string | null): string | null {
    if (!content) return null;
    const text = content
        .replace(/<[^>]*>/g, " ")   // 1. les balises <...> deviennent des espaces
        .replace(/\s+/g, " ")       // 2. plusieurs espaces deviennent un seul
        .trim();                    // 3. pas d'espace au début ni à la fin
    return text.slice(0, 160);      // 4. les 160 premiers caractères
}

// Vérifie le titre envoyé par le formulaire.
// Envoie l'erreur (400) et renvoie null sinon, le titre nettoyé sinon.
function checkLessonTitle(req: Request, res: Response) {
    const title = String(req.body?.title ?? "").trim();

    if (!title) {
        sendError(res, 400, "Le titre de la leçon est obligatoire.", "title");
        return null;
    }
    if (title.length > MAX_TITLE_LENGTH) {
        sendError(res, 400, `Le titre ne doit pas dépasser ${MAX_TITLE_LENGTH} caractères.`, "title");
        return null;
    }
    return title;
}

function currentUserId(res: Response): string {
    return res.locals.session.user.id;
}

// Vérifie que le module existe et appartient au prof connecté.
// Envoie l'erreur (404 / 403) et renvoie null sinon, le module sinon.
async function findOwnedModule(res: Response, moduleId: unknown) {
    const result = await pool.query(
        `SELECT module_id, module_title, created_by FROM module WHERE module_id = $1`,
        [moduleId]
    );
    const module = result.rows[0];

    if (!module) {
        sendError(res, 404, "Ce module est introuvable.");
        return null;
    }
    if (module.created_by !== currentUserId(res)) {
        sendError(res, 403, "Ce module appartient à un autre professeur.");
        return null;
    }
    return module;
}

// Vérifie que la leçon existe et que son module appartient au prof connecté.
// Envoie l'erreur (404 / 403) et renvoie null sinon, la leçon sinon.
async function findOwnedLesson(res: Response, lessonId: unknown) {
    const result = await pool.query(
        `SELECT l.lesson_id, l.lesson_title, l.lesson_content, l.module_id, m.created_by
         FROM lessons l
         JOIN module m ON m.module_id = l.module_id
         WHERE l.lesson_id = $1`,
        [lessonId]
    );
    const lesson = result.rows[0];

    if (!lesson) {
        sendError(res, 404, "Cette leçon est introuvable.");
        return null;
    }
    if (lesson.created_by !== currentUserId(res)) {
        sendError(res, 403, "Cette leçon appartient au module d'un autre professeur.");
        return null;
    }
    return lesson;
}

//POV Teacher

// Le module et ses leçons, avec pour chaque leçon un résumé, son QCM s'il y en a un,
// et sa date de début dans chaque classe du prof qui a ce module
export async function getListLessonModule(req: Request, res: Response) {
    try {
        const module = await findOwnedModule(res, req.params.id);
        if (!module) return;

        // 1. Les leçons du module
        const lessons = await pool.query(
            `SELECT lesson_id, lesson_title, lesson_content FROM lessons WHERE module_id = $1 ORDER BY lesson_id`,
            [module.module_id]
        );

        // 2. Les examens de ces leçons, avec leur nombre de questions
        const exams = await pool.query(
            `SELECT e.lesson_id, e.exam_title,
                    (SELECT count(*) FROM mcq_questions q WHERE q.exam_id = e.exam_id)::int AS question_count
             FROM exams e
             WHERE e.lesson_id = ANY($1)`,
            [lessons.rows.map((l) => l.lesson_id)]
        );

        // 3. Les classes du prof qui ont ce module (pour afficher la date de début de chaque leçon par classe)
        const classes = await pool.query(
            `SELECT c.class_id, c.class_title
             FROM module_class mc
             JOIN class c ON c.class_id = mc.class_id
             WHERE mc.module_id = $1 AND c.created_by = $2
             ORDER BY c.class_title`,
            [module.module_id, currentUserId(res)]
        );

        // 4. Les dates de début déjà choisies pour ces leçons (table date_available : une ligne par classe et par leçon)
        //    to_char : la date en texte "2026-12-12", sans heure ni fuseau horaire
        const dates = await pool.query(
            `SELECT class_id, lesson_id, to_char(date_available, 'YYYY-MM-DD') AS available_from
             FROM date_available WHERE lesson_id = ANY($1)`,
            [lessons.rows.map((l) => l.lesson_id)]
        );

        // 5. On range chaque examen avec sa leçon, et pour chaque leçon sa date dans chaque classe
        //    (available_from = null : la leçon est disponible tout de suite pour cette classe)
        const datas = lessons.rows.map((l) => ({
            lesson_id: l.lesson_id,
            lesson_title: l.lesson_title,
            summary: lessonSummary(l.lesson_content),
            exam: exams.rows.find((e) => e.lesson_id === l.lesson_id) ?? null,
            dates: classes.rows.map((c) => ({
                class_id: c.class_id,
                class_title: c.class_title,
                available_from: dates.rows.find((d) => d.class_id === c.class_id && d.lesson_id === l.lesson_id)?.available_from ?? null,
            })),
        }));

        res.status(200).json({ datas: { module_id: module.module_id, module_title: module.module_title, lessons: datas } });
    } catch (e) {
        handleDatabaseError(res, e, { default: "Impossible de récupérer les leçons du module." });
    }
}

// Une leçon, avec tout son contenu (pour l'aperçu)
export async function getLesson(req: Request, res: Response) {
    try {
        const lesson = await findOwnedLesson(res, req.params.id);
        if (!lesson) return;

        res.status(200).json({
            datas: {
                lesson_id: lesson.lesson_id,
                lesson_title: lesson.lesson_title,
                lesson_content: lesson.lesson_content,
                module_id: lesson.module_id,
            }
        });
    } catch (e) {
        handleDatabaseError(res, e);
    }
}

// Le QCM d'une leçon, pour l'aperçu : titre, seuil, questions et choix (avec les bonnes réponses)
export async function getLessonExam(req: Request, res: Response) {
    try {
        const lesson = await findOwnedLesson(res, req.params.id);
        if (!lesson) return;

        // 1. L'examen de la leçon
        const exam = await pool.query(
            `SELECT exam_id, exam_title, threshold FROM exams WHERE lesson_id = $1`,
            [lesson.lesson_id]
        );
        if (exam.rows.length === 0) {
            return sendError(res, 404, "Cette leçon n'a pas encore de QCM.");
        }
        const examRow = exam.rows[0];

        // 2. Les questions de l'examen
        const questions = await pool.query(
            `SELECT question_id, question_descr FROM mcq_questions WHERE exam_id = $1 ORDER BY question_id`,
            [examRow.exam_id]
        );

        // 3. Les choix de ces questions
        const choices = await pool.query(
            `SELECT question_id, choice, choice_descr, is_correct FROM mcq_choices WHERE question_id = ANY($1) ORDER BY choice`,
            [questions.rows.map((q) => q.question_id)]
        );

        // 4. On range chaque choix dans sa question
        const datas = {
            exam_title: examRow.exam_title,
            threshold: examRow.threshold,
            questions: questions.rows.map((q) => ({
                question: q.question_descr,
                choices: choices.rows
                    .filter((c) => c.question_id === q.question_id)
                    .map((c) => ({ letter: c.choice, text: c.choice_descr, correct: c.is_correct })),
            })),
        };

        res.status(200).json({ datas });
    } catch (e) {
        handleDatabaseError(res, e, { default: "Impossible d'afficher le QCM de cette leçon." });
    }
}

// Importer une page HTML comme nouvelle leçon du module
// Le titre : celui saisi par le prof, sinon le <title> de la page
export async function lessonImportation(req: Request, res: Response) {
    const html = String(req.body?.content ?? "");
    const typedTitle = String(req.body?.title ?? "").trim();
    const title = typedTitle || extractTitle(html) || "";
    const content = cleanHtml(html);

    if (!title) {
        return sendError(res, 400, "Le titre de la leçon est obligatoire : saisissez-le ou ajoutez un <title> à la page.", "title");
    }
    if (title.length > MAX_TITLE_LENGTH) {
        return sendError(res, 400, `Le titre ne doit pas dépasser ${MAX_TITLE_LENGTH} caractères.`, "title");
    }
    // Une fois nettoyée, la page doit encore contenir du texte (pas seulement des balises vides)
    if (!lessonSummary(content)) {
        return sendError(res, 400, "La page est vide une fois le HTML nettoyé.", "content");
    }

    try {
        const module = await findOwnedModule(res, req.params.id);
        if (!module) return;

        await pool.query(
            `INSERT INTO lessons (lesson_title, lesson_content, module_id) VALUES ($1, $2, $3)`,
            [title, content, module.module_id]
        );
        res.status(201).json({ message: `La leçon « ${title} » a été importée.` });
    } catch (e) {
        handleDatabaseError(res, e, { default: "La leçon n'a pas pu être importée." });
    }
}

// Modifier une leçon : son titre et son contenu HTML (body : { title, content }).
export async function updateLesson(req: Request, res: Response) {
    const title = checkLessonTitle(req, res);
    if (!title) return;

    const content = cleanHtml(String(req.body?.content ?? ""));
    // Le contenu doit encore contenir du texte une fois nettoyé (manquant ou vide : 400)
    if (!lessonSummary(content)) {
        return sendError(res, 400, "Le contenu de la leçon est vide une fois le HTML nettoyé.", "content");
    }

    try {
        const lesson = await findOwnedLesson(res, req.params.id);
        if (!lesson) return;

        await pool.query(
            `UPDATE lessons SET lesson_title = $1, lesson_content = $2 WHERE lesson_id = $3`,
            [title, content, lesson.lesson_id]
        );
        res.status(200).json({ message: `La leçon « ${title} » a été modifiée.` });
    } catch (e) {
        handleDatabaseError(res, e, { "22001": `Le titre ne doit pas dépasser ${MAX_TITLE_LENGTH} caractères.` });
    }
}

export async function deleteLesson(req: Request, res: Response) {
    try {
        const lesson = await findOwnedLesson(res, req.params.id);
        if (!lesson) return;

        // Si des étudiants ont déjà passé le QCM de la leçon, on ne la supprime pas : on perdrait leurs notes
        const results = await pool.query(
            `SELECT count(*)::int AS n FROM result_exam r JOIN exams e ON e.exam_id = r.exam_id WHERE e.lesson_id = $1`,
            [lesson.lesson_id]
        );
        if (results.rows[0].n > 0) {
            return sendError(res, 409, "Des étudiants ont déjà passé le QCM de cette leçon : elle ne peut plus être supprimée.");
        }

        // Supprimer la leçon supprime aussi son QCM, ses questions et ses choix (ON DELETE CASCADE)
        await pool.query(`DELETE FROM lessons WHERE lesson_id = $1`, [lesson.lesson_id]);
        res.status(200).json({ message: `La leçon « ${lesson.lesson_title} » a été supprimée.` });
    } catch (e) {
        handleDatabaseError(res, e, { default: "La leçon n'a pas pu être supprimée." });
    }
}
