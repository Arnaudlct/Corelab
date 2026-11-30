import pool from "../../database/db.ts";
import type { Response, Request } from "express";
import { sendError, handleDatabaseError } from "../../lib/httpErrors.ts";

const CLASS_NOT_FOUND = "Cette classe est introuvable.";
const CLASS_FORBIDDEN = "Vous n'avez pas accès à cette classe.";

function currentUserId(res: Response): string {
    return res.locals.session.user.id;
}

async function ensureClassOwner(res: Response, classId: unknown, userId: string): Promise<boolean> {
    const result = await pool.query(`SELECT created_by FROM class WHERE class_id = $1`, [classId]);
    const row = result.rows[0];

    if (!row) {
        sendError(res, 404, CLASS_NOT_FOUND);
        return false;
    }
    if (row.created_by !== userId) {
        sendError(res, 403, CLASS_FORBIDDEN);
        return false;
    }
    return true;
}

//POV Teacher

export async function classCreation(req: Request, res: Response) {
    const { title, description } = req.body;

    try {
        await pool.query(
            `INSERT INTO class (class_title, description, created_by) VALUES ($1, $2, $3)`,
            [title, description, currentUserId(res)]
        );
        res.status(201).json({ message: `La classe « ${title} » a été créée.` });
    } catch (e) {
        handleDatabaseError(res, e, { "22001": "Le titre ne doit pas dépasser 75 caractères." });
    }
}

export async function classList(req: Request, res: Response) {
    try {
        const result = await pool.query(
            `SELECT c.class_id, c.class_title, c.description, COUNT(uc.user_id)::int AS student_count
             FROM class c
             LEFT JOIN users_class uc ON uc.class_id = c.class_id
             WHERE c.created_by = $1
             GROUP BY c.class_id
             ORDER BY c.class_title ASC`,
            [currentUserId(res)]
        );
        res.status(200).json({ datas: result.rows });
    } catch (e) {
        handleDatabaseError(res, e, { default: "Impossible de récupérer vos classes." });
    }
}

export async function individualClass(req: Request, res: Response) {
    const classId = req.params.id;

    try {
        if (!(await ensureClassOwner(res, classId, currentUserId(res)))) return;
        const result = await pool.query(`SELECT class_title, description FROM class WHERE class_id = $1`, [classId]);
        res.status(200).json({ datas: result.rows });
    } catch (e) {
        handleDatabaseError(res, e);
    }
}

export async function studentClassRegistration(req: Request, res: Response) {
    const { class_id: classId, idStudent: studentId } = req.body;

    try {
        if (!(await ensureClassOwner(res, classId, currentUserId(res)))) return;

        const student = await pool.query(`SELECT name, role FROM "user" WHERE id = $1`, [studentId]);
        const studentRow = student.rows[0];
        if (!studentRow) {
            return sendError(res, 404, "Cet étudiant est introuvable.");
        }
        if (studentRow.role !== "student") {
            return sendError(res, 400, "Seuls les étudiants peuvent être inscrits dans une classe.");
        }

        await pool.query(`INSERT INTO users_class (class_id, user_id) VALUES ($1, $2)`, [classId, studentId]);
        res.status(201).json({ message: `${studentRow.name} a été inscrit(e) dans la classe.` });
    } catch (e) {
        handleDatabaseError(res, e, {
            "23505": "Cet étudiant est déjà inscrit dans cette classe.",
            "23503": "La classe ou l'étudiant n'existe plus.",
        });
    }
}

export async function getListStudentClass(req: Request, res: Response) {
    const classId = req.params.id;

    try {
        if (!(await ensureClassOwner(res, classId, currentUserId(res)))) return;
        const result = await pool.query(
            `SELECT u.id, u.name, u.email FROM "user" u JOIN users_class ON u.id = users_class.user_id WHERE users_class.class_id = $1 ORDER BY u.name;`,
            [classId]
        );
        res.status(200).json({ datas: result.rows });
    } catch (e) {
        handleDatabaseError(res, e);
    }
}

export async function deleteStudentClass(req: Request, res: Response) {
    const { class_id: classId, idStudent: studentId } = req.body;

    try {
        if (!(await ensureClassOwner(res, classId, currentUserId(res)))) return;

        const result = await pool.query(
            `DELETE FROM users_class WHERE class_id = $1 AND user_id = $2`,
            [classId, studentId]
        );
        if (result.rowCount === 0) {
            return sendError(res, 404, "Cet étudiant n'est pas inscrit dans cette classe.");
        }
        res.status(200).json({ message: "L'étudiant(e) a été désinscrit(e) avec succès." });
    } catch (e) {
        handleDatabaseError(res, e);
    }
}

export async function updateClass(req: Request, res: Response) {
    const classId = req.params.id;

    const { title, description } = req.body;

    try {
        if (!(await ensureClassOwner(res, classId, currentUserId(res)))) return;
        await pool.query(
            `UPDATE class SET class_title = $1, description = $2 WHERE class_id = $3`,
            [title, description, classId]
        );
        res.status(200).json({ message: "Le titre et la description ont été modifiés avec succès." });
    } catch (e) {
        handleDatabaseError(res, e, { "22001": "Le titre ne doit pas dépasser 75 caractères." });
    }
}

// Modules d'une classe (table module_class)

export async function getListModuleClass(req: Request, res: Response) {
    const classId = req.params.id;

    try {
        if (!(await ensureClassOwner(res, classId, currentUserId(res)))) return;
        const result = await pool.query(
            `SELECT m.module_id, m.module_title, m.description
             FROM module_class mc JOIN module m ON m.module_id = mc.module_id
             WHERE mc.class_id = $1
             ORDER BY m.module_title`,
            [classId]
        );
        res.status(200).json({ datas: result.rows });
    } catch (e) {
        handleDatabaseError(res, e, { default: "Impossible de récupérer les modules de la classe." });
    }
}

export async function moduleClassRegistration(req: Request, res: Response) {
    const { class_id: classId, module_id: moduleId } = req.body;

    if (!moduleId) return sendError(res, 400, "Aucun module n'est sélectionné.", "module");

    try {
        if (!(await ensureClassOwner(res, classId, currentUserId(res)))) return;

        const module = await pool.query(`SELECT module_title, created_by FROM module WHERE module_id = $1`, [moduleId]);
        const moduleRow = module.rows[0];
        if (!moduleRow) {
            return sendError(res, 404, "Ce module est introuvable.", "module");
        }
        // Un prof n'attribue à ses classes que les modules qu'il a créés
        if (moduleRow.created_by !== currentUserId(res)) {
            return sendError(res, 403, "Ce module appartient à un autre professeur : vous ne pouvez pas l'attribuer à votre classe.", "module");
        }

        await pool.query(`INSERT INTO module_class (class_id, module_id) VALUES ($1, $2)`, [classId, moduleId]);
        res.status(201).json({ message: `Le module « ${moduleRow.module_title} » a été attribué à la classe.` });
    } catch (e) {
        handleDatabaseError(res, e, {
            "23505": "Ce module est déjà attribué à cette classe.",
            "23503": "La classe ou le module n'existe plus.",
        });
    }
}

export async function deleteModuleClass(req: Request, res: Response) {
    const { class_id: classId, module_id: moduleId } = req.body;

    try {
        if (!(await ensureClassOwner(res, classId, currentUserId(res)))) return;

        const result = await pool.query(
            `DELETE FROM module_class WHERE class_id = $1 AND module_id = $2`,
            [classId, moduleId]
        );
        if (result.rowCount === 0) {
            return sendError(res, 404, "Ce module n'est pas attribué à cette classe.");
        }
        res.status(200).json({ message: "Le module a été retiré de la classe." });
    } catch (e) {
        handleDatabaseError(res, e);
    }
}

//POV Student

export async function getListClassStudent(req: Request, res: Response) {
    try {
        const result = await pool.query(
            // teacher_name : le nom du prof qui a créé la classe
            // modules : la liste des modules de la classe [{ module_id, module_title }], [] s'il n'y en a pas
            `SELECT c.class_id, c.class_title, c.description, teacher.name AS teacher_name,
                    COALESCE(
                        (SELECT json_agg(json_build_object('module_id', m.module_id, 'module_title', m.module_title) ORDER BY m.module_title)
                           FROM module_class mc JOIN module m ON m.module_id = mc.module_id
                          WHERE mc.class_id = c.class_id),
                        '[]'
                    ) AS modules
             FROM class c
             JOIN users_class ON users_class.class_id = c.class_id
             JOIN "user" teacher ON teacher.id = c.created_by
             WHERE users_class.user_id = $1
             ORDER BY class_title;`,
            [currentUserId(res)]
        );
        res.status(200).json({ datas: result.rows });
    } catch (e) {
        handleDatabaseError(res, e, { default: "Impossible de récupérer vos classes." });
    }
}
