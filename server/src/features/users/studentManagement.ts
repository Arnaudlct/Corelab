import type { Response, Request } from 'express';
import { auth } from '../../lib/auth.ts';
import { generate } from 'generate-password';
import pool from '../../database/db.ts';
import { sendError, handleDatabaseError } from '../../lib/httpErrors.ts';


type importRow = {
    line : number,
    name : string,
    email : string,
    status : "created" | "exists" | "invalid" | "error",
    message : string
}

const IMPORT_MAX_ROWS = 200;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function studentInscription(req: Request, res: Response) {
    const name = String(req.body?.name ?? "").trim();
    const email = String(req.body?.email ?? "").trim().toLowerCase();

    if (!name) {
        return sendError(res, 400, "Le nom et prénom est obligatoire.", "name")
    }
    if (!email) {
        return sendError(res, 400, "L'email est obligatoire.", "email")
    }
    if (!EMAIL_REGEX.test(email)) {
        return sendError(res, 400, "L'email n'est pas valide.", "email")
    }

    try {
        const existing = await pool.query(`SELECT id FROM "user" WHERE lower(email) = $1`, [email]);
        if (existing.rows.length > 0) {
            return sendError(res, 409, "Un compte existe déjà avec cet email.", "email")
        }

        await auth.api.createUser({
            body: {
                name : name,
                email : email,
                password : generate ({
                    length : 16,
                    numbers: true,
                    symbols : true
                }),
                role : "student"
            }
        })
        res.status(201).json({message : `Le compte de ${name} a été créé.`})
    } catch (e) {
        handleDatabaseError(res, e, { default: "Le compte n'a pas pu être créé. Réessayez plus tard." })
    }
}

export async function studentList(req: Request, res: Response) {
    try {
        const result = await pool.query(`SELECT id, name, email, "createdAt", "updatedAt" FROM "user" WHERE role = 'student' ORDER BY name ASC`);

        res.status(200).json({data: result.rows})
    } catch (e) {
        handleDatabaseError(res, e, { default: "Impossible de récupérer la liste des étudiants." })
    }
}

function checkImportRow(name : string, email : string, emailsSeen : Set<string>) : string | null {
    if (!name && !email) return "Nom et email manquants.";
    if (!name) return "Le nom est manquant.";
    if (!email) return "L'email est manquant.";
    if (!EMAIL_REGEX.test(email)) return "L'email n'est pas valide.";
    if (emailsSeen.has(email)) return "Cet email apparaît plusieurs fois dans le fichier.";
    return null;
}

function importSummary(rows : Array<importRow>) : string {
    const count = (status : importRow["status"]) => rows.filter((row) => row.status === status).length;
    const created = count("created");
    const exists = count("exists");
    const invalid = count("invalid");
    const errors = count("error");

    const parts = [`${created} étudiant${created > 1 ? "s" : ""} importé${created > 1 ? "s" : ""}`];
    if (exists > 0) parts.push(`${exists} déjà inscrit${exists > 1 ? "s" : ""}`);
    if (invalid > 0) parts.push(`${invalid} ligne${invalid > 1 ? "s" : ""} invalide${invalid > 1 ? "s" : ""}`);
    if (errors > 0) parts.push(`${errors} en erreur`);
    return parts.join(", ") + ".";
}

export async function studentImportation(req: Request, res: Response) {
    const datas = req.body;

    if (!Array.isArray(datas) || datas.length === 0) {
        return sendError(res, 400, "Le fichier ne contient aucun étudiant.")
    }
    if (datas.length > IMPORT_MAX_ROWS) {
        return sendError(res, 400, `Le fichier contient ${datas.length} lignes : la limite est de ${IMPORT_MAX_ROWS} étudiants par import.`)
    }

    try {
        const emails = datas.map((data) => String(data?.email ?? "").trim().toLowerCase());
        const existing = await pool.query(`SELECT email FROM "user" WHERE lower(email) = ANY($1)`, [emails]);
        const existingEmails = new Set(existing.rows.map((row) => String(row.email).toLowerCase()));

        const emailsSeen = new Set<string>();
        const rows : Array<importRow> = [];

        for (const [index, data] of datas.entries()) {
            const name = String(data?.name ?? "").trim();
            const email = String(data?.email ?? "").trim().toLowerCase();
            const line = index + 2;

            const error = checkImportRow(name, email, emailsSeen);
            if (error) {
                rows.push({line, name, email, status: "invalid", message: error});
                continue;
            }
            emailsSeen.add(email);

            if (existingEmails.has(email)) {
                rows.push({line, name, email, status: "exists", message: "Un compte existe déjà avec cet email."});
                continue;
            }

            try {
                await auth.api.createUser({
                    body: {
                        name : name,
                        email : email,
                        password : generate ({
                            length : 16,
                            numbers: true,
                            symbols : true
                        }),
                        role : "student"
                    }
                })
                rows.push({line, name, email, status: "created", message: "Compte créé."});
            } catch (e) {
                console.log("Erreur : ", e)
                rows.push({line, name, email, status: "error", message: "Le compte n'a pas pu être créé."});
            }
        }

        const created = rows.some((row) => row.status === "created");
        res.status(created ? 201 : 200).json({message : importSummary(rows), datas : rows})
    } catch (e) {
        handleDatabaseError(res, e, { default: "L'import a échoué. Réessayez plus tard." })
    }
}
