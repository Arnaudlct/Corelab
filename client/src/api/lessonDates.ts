const API_URL = import.meta.env.VITE_API_SERVER;

// Dates de début des leçons par classe, côté prof (voir server/src/features/lesson-dates).
// Les dates se lisent avec la liste des leçons du module (lesson.dates, dans api/lessons.ts) :
// ce fichier sert seulement à les enregistrer.

// Ce que renvoient les fonctions de ce fichier :
// ok = true si le serveur a accepté, message = le message à afficher, datas = les données reçues
export type lessonDatesResult<T> = {
    ok : boolean,
    message : string,
    datas : T
}

const NETWORK_ERROR = "Impossible de joindre le serveur. Vérifiez votre connexion internet.";

// Utilisé seulement si le serveur n'a pas mis de message dans sa réponse
const DEFAULT_ERROR = "Une erreur est survenue.";

// Choisir la date de début d'une leçon qui n'en a pas encore pour la classe. availableFrom : "2026-12-12"
export async function createClassLessonDate(classId : number, lessonId : number, availableFrom : string): Promise<lessonDatesResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/lesson-dates/class/${classId}/lesson/${lessonId}`, {
            method: "POST",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify({ available_from: availableFrom })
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

// Changer la date de début d'une leçon qui en a déjà une pour la classe. availableFrom : "2026-12-20"
export async function updateClassLessonDate(classId : number, lessonId : number, availableFrom : string): Promise<lessonDatesResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/lesson-dates/class/${classId}/lesson/${lessonId}`, {
            method: "PUT",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify({ available_from: availableFrom })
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

// Retirer la date de début : la leçon est disponible tout de suite pour la classe
export async function removeClassLessonDate(classId : number, lessonId : number): Promise<lessonDatesResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/lesson-dates/class/${classId}/lesson/${lessonId}`, {
            method: "DELETE",
            credentials: "include"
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
