import pool from "../../database/db.ts";
import type { Response, Request } from "express";
import { sendError, handleDatabaseError } from "../../lib/httpErrors.ts";

// Date de début des leçons, par classe (table date_available : une ligne par classe et par leçon).
// Le jour venu, les étudiants de la classe reçoivent un mail (lessonNotifications.ts).
// Pas de ligne pour une classe et une leçon = la leçon est disponible tout de suite pour cette classe.
//
// Le prof choisit les dates depuis la page des leçons du module (panneau « Dates de début ») :
// la liste des leçons (GET /api/lessons/module/:id) donne déjà la date de chaque leçon dans chaque classe,
// ce fichier sert seulement à les enregistrer.

function currentUserId(res: Response): string {
    return res.locals.session.user.id;
}

// Vérifie que la classe existe et appartient au prof connecté.
// Envoie l'erreur (404 / 403) et renvoie null sinon, la classe sinon.
async function findOwnedClass(res: Response, classId: unknown) {
    const result = await pool.query(
        `SELECT class_id, class_title, created_by FROM class WHERE class_id = $1`,
        [classId]
    );
    const myClass = result.rows[0];
    if (!myClass) {
        sendError(res, 404, "Cette classe est introuvable.");
        return null;
    }
    if (myClass.created_by !== currentUserId(res)) {
        sendError(res, 403, "Cette classe appartient à un autre professeur.");
        return null;
    }
    return myClass;
}

// Vérifie la date envoyée par le formulaire : une vraie date au format AAAA-MM-JJ.
// new Date("2026-02-31") donnerait le 3 mars : on vérifie donc que la date relue est la même que celle envoyée.
function isValidDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value);
    if (isNaN(date.getTime())) return false;
    return date.toISOString().slice(0, 10) === value;
}

// Vérifie que la classe appartient au prof connecté et que la leçon fait partie d'un module de cette classe.
// Envoie l'erreur (404 / 403) et renvoie null sinon, la classe et la leçon sinon.
async function findClassLesson(res: Response, classId: unknown, lessonId: unknown) {
    const myClass = await findOwnedClass(res, classId);
    if (!myClass) return null;

    const lesson = await pool.query(
        `SELECT l.lesson_id, l.lesson_title
         FROM lessons l
         JOIN module_class mc ON mc.module_id = l.module_id
         WHERE l.lesson_id = $1 AND mc.class_id = $2`,
        [lessonId, myClass.class_id]
    );
    if (!lesson.rows[0]) {
        sendError(res, 404, "Cette leçon ne fait pas partie des modules de la classe.");
        return null;
    }
    return {
        class_id: myClass.class_id,
        class_title: myClass.class_title,
        lesson_id: lesson.rows[0].lesson_id,
        lesson_title: lesson.rows[0].lesson_title,
    };
}

//POV Teacher

// Choisir la date de début d'une leçon pour une classe qui n'en a pas encore.
// body : { available_from: "2026-12-12" }
export async function createClassLessonDate(req: Request, res: Response) {
    const value = String(req.body?.available_from ?? "").trim();
    if (!isValidDate(value)) {
        return sendError(res, 400, "La date de début n'est pas valide.", "available_from");
    }

    try {
        const target = await findClassLesson(res, req.params.classId, req.params.lessonId);
        if (!target) return;

        await pool.query(
            `INSERT INTO date_available (class_id, lesson_id, date_available) VALUES ($1, $2, $3)`,
            [target.class_id, target.lesson_id, value]
        );

        // "2026-12-12" → "12/12/2026" pour le message
        res.status(201).json({ message: `La leçon « ${target.lesson_title} » sera disponible pour ${target.class_title} à partir du ${value.split("-").reverse().join("/")}.` });
    } catch (e) {
        // 23505 : la classe a déjà une date pour cette leçon (une seule ligne par classe et par leçon)
        handleDatabaseError(res, e, {
            "23505": "Cette leçon a déjà une date de début pour cette classe : modifiez-la.",
            default: "La date de début n'a pas pu être enregistrée.",
        });
    }
}

// Changer la date de début d'une leçon pour une classe qui en a déjà une.
// body : { available_from: "2026-12-20" }
export async function updateClassLessonDate(req: Request, res: Response) {
    const value = String(req.body?.available_from ?? "").trim();
    if (!isValidDate(value)) {
        return sendError(res, 400, "La date de début n'est pas valide.", "available_from");
    }

    try {
        const target = await findClassLesson(res, req.params.classId, req.params.lessonId);
        if (!target) return;

        const result = await pool.query(
            `UPDATE date_available SET date_available = $1 WHERE class_id = $2 AND lesson_id = $3`,
            [value, target.class_id, target.lesson_id]
        );
        // Aucune ligne modifiée : la classe n'a pas encore de date pour cette leçon
        if (result.rowCount === 0) {
            return sendError(res, 404, "Cette leçon n'a pas encore de date de début pour cette classe.");
        }

        // "2026-12-20" → "20/12/2026" pour le message
        res.status(200).json({ message: `La leçon « ${target.lesson_title} » sera disponible pour ${target.class_title} à partir du ${value.split("-").reverse().join("/")}.` });
    } catch (e) {
        handleDatabaseError(res, e, { default: "La date de début n'a pas pu être modifiée." });
    }
}

// Retirer la date de début d'une leçon pour une classe : la leçon est disponible tout de suite.
export async function deleteClassLessonDate(req: Request, res: Response) {
    try {
        const target = await findClassLesson(res, req.params.classId, req.params.lessonId);
        if (!target) return;

        await pool.query(
            `DELETE FROM date_available WHERE class_id = $1 AND lesson_id = $2`,
            [target.class_id, target.lesson_id]
        );
        res.status(200).json({ message: `La leçon « ${target.lesson_title} » est disponible tout de suite pour ${target.class_title}.` });
    } catch (e) {
        handleDatabaseError(res, e, { default: "La date de début n'a pas pu être retirée." });
    }
}
