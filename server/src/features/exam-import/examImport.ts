import pool from "../../database/db.ts";
import type { Response, Request } from "express";
import { sendError, handleDatabaseError } from "../../lib/httpErrors.ts";

// Import d'un QCM dans une leçon, comme l'import des étudiants :
// le front lit le fichier CSV (Papa.parse) et envoie ses lignes en JSON,
// le serveur vérifie chaque ligne puis enregistre l'examen.
// Tout ou rien : une seule ligne invalide et rien n'est enregistré.
//
// Une ligne reçue : { line, question, a, b, c, d, ..., reponses } (en-têtes en minuscules, sans accents)

type questionRow = Record<string, string | undefined>

type choice = {
    letter : string,
    text : string,
    correct : boolean
}

type question = {
    question : string,
    choices : Array<choice>
}

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const MAX_QUESTIONS = 100;
const MAX_TEXT_LENGTH = 1000;
const MAX_TITLE_LENGTH = 200; // exams.exam_title est un varchar(200)

function plural(count : number, word : string) {
    return `${count} ${word}${count > 1 ? "s" : ""}`;
}

// Vérifie une ligne du fichier et renvoie la question, ou le message d'erreur
function checkQuestionRow(row : questionRow) : question | string {
    const text = (row.question ?? "").trim();
    if (!text) return "L'intitulé de la question est manquant.";
    if (text.length > MAX_TEXT_LENGTH) return `L'intitulé dépasse ${MAX_TEXT_LENGTH} caractères.`;

    // Les choix remplis gardent la lettre de leur colonne (A, C… même si B est vide)
    const choices = LETTERS
        .map((letter) => ({ letter, text: (row[letter.toLowerCase()] ?? "").trim(), correct: false }))
        .filter((c) => c.text !== "");

    if (choices.length < 2) return "Une question doit avoir au moins 2 choix remplis.";
    if (choices.some((c) => c.text.length > MAX_TEXT_LENGTH)) return `Un choix dépasse ${MAX_TEXT_LENGTH} caractères.`;
    const texts = choices.map((c) => c.text.toLowerCase());
    if (new Set(texts).size !== texts.length) return "Deux choix ont le même texte.";

    // Bonnes réponses : « A », « A,C », « A+C », « A C » ou « ac »
    const answer = (row.reponses ?? row.reponse ?? "").toUpperCase().replace(/[\s,;+/]/g, "");
    if (!answer) return "Aucune bonne réponse : indique au moins une lettre (A, B…).";
    for (const letter of answer) {
        const found = choices.find((c) => c.letter === letter);
        if (!found) return `La réponse ${letter} ne correspond à aucun choix rempli.`;
        found.correct = true;
    }

    return { question: text, choices };
}

// Résultat d'une ligne du fichier, renvoyé au front pour l'afficher dans le tableau
type importRow = {
    line : number,
    question : string,
    status : "valid" | "imported" | "duplicate" | "invalid",
    message : string
}

// Vérifie chaque ligne du fichier, comme l'import des étudiants :
// les lignes valides deviennent des questions, les autres sont signalées.
// Les questions en double ne bloquent pas l'import : elles sont signalées et ignorées.
function checkRows(rows : Array<questionRow>) {
    const results : Array<importRow> = [];
    const questions : Array<question> = [];
    const firstLine = new Map<string, number>();

    rows.forEach((row, index) => {
        // Vrai numéro de ligne envoyé par le front (les lignes vides ont été retirées),
        // sinon on le calcule : ligne 1 = en-tête du fichier CSV
        const line = Number(row.line) || index + 2;
        const text = (row.question ?? "").trim();
        const result = checkQuestionRow(row);

        if (typeof result === "string") {
            results.push({ line, question: text, status: "invalid", message: result });
            return;
        }

        // Question en double : on garde la première, on ignore les suivantes
        const key = result.question.toLowerCase();
        const first = firstLine.get(key);
        if (first !== undefined) {
            results.push({ line, question: text, status: "duplicate", message: `Question en double (identique à la ligne ${first}) : elle a été ignorée.` });
            return;
        }
        firstLine.set(key, line);
        questions.push(result);
        results.push({ line, question: text, status: "valid", message: "Question valide." });
    });

    return { questions, results };
}

// Construit la phrase de résumé, ex : "3 questions importées, 1 en double ignorée."
function importSummary(results : Array<importRow>) : string {
    const imported = results.filter((row) => row.status === "imported").length;
    const duplicate = results.filter((row) => row.status === "duplicate").length;

    const summary = `${plural(imported, "question")} importée${imported > 1 ? "s" : ""}`;
    return duplicate > 0 ? `${summary}, ${duplicate} en double ignorée${duplicate > 1 ? "s" : ""}.` : `${summary}.`;
}

// Vérifie que la leçon existe et appartient au prof connecté (créateur du module).
// Envoie l'erreur (404 / 403) et renvoie false sinon.
async function ensureLessonOwner(res : Response, lessonId : unknown) : Promise<boolean> {
    const result = await pool.query(
        `SELECT m.created_by FROM lessons l JOIN module m ON m.module_id = l.module_id WHERE l.lesson_id = $1`,
        [lessonId]
    );
    const row = result.rows[0];
    const { id } = res.locals.session.user;

    if (!row) {
        sendError(res, 404, "Leçon introuvable.");
        return false;
    }
    if (row.created_by !== id) {
        sendError(res, 403, "Cette leçon appartient au module d'un autre professeur : vous ne pouvez pas y importer de QCM.");
        return false;
    }
    return true;
}

// L'examen déjà rattaché à la leçon, ou null : s'il existe, c'est un réimport
async function findExam(lessonId : unknown) {
    const result = await pool.query(`SELECT exam_id FROM exams WHERE lesson_id = $1`, [lessonId]);
    return result.rows[0] ?? null;
}

// Nombre d'étudiants qui ont déjà passé cet examen
// DISTINCT user_id : un étudiant qui a fait 3 tentatives compte une seule fois
async function countResults(examId : number) : Promise<number> {
    const result = await pool.query(`SELECT count(DISTINCT user_id)::int AS n FROM result_exam WHERE exam_id = $1`, [examId]);
    return result.rows[0].n;
}

//POV Teacher

export async function examImportation(req : Request, res : Response) {
    const lessonId = req.params.id;
    const title = String(req.body?.title ?? "").trim();
    const threshold = String(req.body?.threshold ?? "").trim();
    const rows : Array<questionRow> = Array.isArray(req.body?.questions) ? req.body.questions : [];

    // Formulaire et fichier : on vérifie avant de toucher à la base
    if (!title) return sendError(res, 400, "Le titre de l'examen est obligatoire.");
    if (title.length > MAX_TITLE_LENGTH) return sendError(res, 400, `Le titre dépasse ${MAX_TITLE_LENGTH} caractères.`);
    if (!/^\d+$/.test(threshold) || Number(threshold) > 100) {
        return sendError(res, 400, "Le seuil de réussite est obligatoire : un entier de 0 à 100.");
    }
    if (rows.length === 0) return sendError(res, 400, "Le fichier ne contient aucune question.");
    if (!("question" in rows[0]!) || !("reponses" in rows[0]! || "reponse" in rows[0]!)) {
        return sendError(res, 400, "En-tête attendu : question;A;B;…;reponses (de 2 à 8 colonnes de choix).");
    }
    if (rows.length > MAX_QUESTIONS) {
        return sendError(res, 400, `Le fichier contient ${rows.length} lignes : un QCM ne peut pas dépasser ${MAX_QUESTIONS} questions.`);
    }

    let client;
    try {
        if (!(await ensureLessonOwner(res, lessonId))) return;

        const existingExam = await findExam(lessonId);
        if (existingExam) {
            // Réimport : interdit si des étudiants ont déjà passé l'examen, leurs notes ne correspondraient plus
            const results = await countResults(existingExam.exam_id);
            if (results > 0) {
                return sendError(res, 409, `Cet examen a déjà été passé par ${plural(results, "étudiant")} : il ne peut plus être remplacé.`);
            }
        }

        const { questions, results: rowsResult } = checkRows(rows);

        // Tout ou rien : une seule ligne invalide et rien n'est enregistré, le résultat des lignes montre pourquoi
        const invalid = rowsResult.filter((row) => row.status === "invalid").length;
        if (invalid > 0) {
            return res.status(422).json({ message: `${plural(invalid, "ligne")} invalide${invalid > 1 ? "s" : ""} à corriger : rien n'a été enregistré.`, datas: rowsResult });
        }

        // Une seule transaction : si une écriture échoue, rien n'est enregistré
        client = await pool.connect();
        await client.query("BEGIN");

        // Crée l'examen de la leçon, ou met à jour son titre et son seuil (réimport)
        const exam = await client.query(
            `INSERT INTO exams (exam_title, threshold, lesson_id) VALUES ($1, $2, $3)
             ON CONFLICT (lesson_id) DO UPDATE SET exam_title = EXCLUDED.exam_title, threshold = EXCLUDED.threshold
             RETURNING exam_id`,
            [title, Number(threshold), lessonId]
        );
        const examId = exam.rows[0].exam_id;

        // Réimport : les anciennes questions sont remplacées (les choix suivent par ON DELETE CASCADE)
        await client.query(`DELETE FROM mcq_questions WHERE exam_id = $1`, [examId]);

        for (const q of questions) {
            const inserted = await client.query(
                `INSERT INTO mcq_questions (exam_id, question_descr) VALUES ($1, $2) RETURNING question_id`,
                [examId, q.question]
            );
            for (const c of q.choices) {
                await client.query(
                    `INSERT INTO mcq_choices (question_id, choice_descr, is_correct, choice) VALUES ($1, $2, $3, $4)`,
                    [inserted.rows[0].question_id, c.text, c.correct, c.letter]
                );
            }
        }

        await client.query("COMMIT");

        // Les lignes valides sont maintenant enregistrées
        const imported = rowsResult.map((row) => row.status === "valid" ? { ...row, status: "imported" as const, message: "Question importée." } : row);
        res.status(201).json({ message: importSummary(imported), datas: imported });
    } catch (e) {
        await client?.query("ROLLBACK");
        handleDatabaseError(res, e, { default: "L'import a échoué. Réessayez plus tard." });
    } finally {
        client?.release();
    }
}
