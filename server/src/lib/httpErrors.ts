import type { Response } from "express";

// Helpers to send clear, error-specific messages to the client.
// Everything here is a plain function: no error classes.

type HttpError = {
    status: number;
    message: string;
};

// Custom message per PostgreSQL error code, e.g. { "23505": "Déjà inscrit." }.
// The "default" key replaces the generic message for unknown errors (500).
export type DatabaseMessages = Partial<Record<string, string>>;

// field (optionnel) : le nom du champ du formulaire concerné, pour que le front le mette en rouge
export function sendError(res: Response, status: number, message: string, field?: string) {
    return res.status(status).json(field ? { message, field } : { message });
}

function getErrorCode(e: unknown): string | undefined {
    if (typeof e === "object" && e !== null && "code" in e && typeof e.code === "string") {
        return e.code;
    }
    return undefined;
}

// Turns a PostgreSQL / connection error into an HTTP status and a readable message.
export function databaseError(e: unknown, messages: DatabaseMessages = {}): HttpError {
    const code = getErrorCode(e);
    const custom = code ? messages[code] : undefined;

    switch (code) {
        case "23505": // unique_violation
            return { status: 409, message: custom ?? "Cette donnée existe déjà." };
        case "23503": // foreign_key_violation
            return { status: 404, message: custom ?? "Une ressource liée est introuvable." };
        case "23502": // not_null_violation
            return { status: 400, message: custom ?? "Un champ obligatoire est manquant." };
        case "22001": // string_data_right_truncation
            return { status: 400, message: custom ?? "Une des valeurs envoyées est trop longue." };
        case "22P02": // invalid_text_representation
            return { status: 400, message: custom ?? "Une des valeurs envoyées a un format invalide." };
        case "ECONNREFUSED":
        case "ETIMEDOUT":
        case "57P01": // admin_shutdown
        case "57P03": // cannot_connect_now
            return { status: 503, message: custom ?? "La base de données est momentanément indisponible. Réessayez plus tard." };
        default:
            return { status: 500, message: custom ?? messages.default ?? "Une erreur interne est survenue. Réessayez plus tard." };
    }
}

export function handleDatabaseError(res: Response, e: unknown, messages: DatabaseMessages = {}) {
    const { status, message } = databaseError(e, messages);
    if (status >= 500) {
        console.error(e);
    }
    return sendError(res, status, message);
}
