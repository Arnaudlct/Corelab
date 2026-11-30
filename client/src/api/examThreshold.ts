const API_URL = import.meta.env.VITE_API_SERVER;

// Fichier TEMPORAIRE : modifier le seuil de réussite du QCM d'une leçon, côté prof

export type examThreshold = {
    lesson_title : string,
    exam_title : string,
    threshold : number,       // en %
    student_count : number    // nombre d'étudiants qui ont déjà passé le QCM
}

// Ce que renvoient les fonctions de ce fichier :
// ok = true si le serveur a accepté, message = le message à afficher, datas = les données reçues
export type examThresholdResult<T> = {
    ok : boolean,
    message : string,
    datas : T
}

const NETWORK_ERROR = "Impossible de joindre le serveur. Vérifiez votre connexion internet.";

// Utilisé seulement si le serveur n'a pas mis de message dans sa réponse
const DEFAULT_ERROR = "Une erreur est survenue.";

export async function getExamThreshold(lessonId : string | undefined): Promise<examThresholdResult<examThreshold | null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/exam-threshold/lesson/${lessonId}`, {
            method: "GET",
            credentials: "include"
        });
        const result = await res.json();

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: null };
        }
        return { ok: true, message: "", datas: result.datas };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}

// threshold : le texte du champ (ex : "60"), c'est le serveur qui vérifie que c'est un entier de 0 à 100
export async function updateExamThreshold(lessonId : string | undefined, threshold : string): Promise<examThresholdResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/exam-threshold/lesson/${lessonId}`, {
            method: "PUT",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify({ threshold })
        });
        const result = await res.json();

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: null };
        }
        return { ok: true, message: result.message, datas: null };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}
