const API_URL = import.meta.env.VITE_API_SERVER;

// Gestion des leçons d'un module, côté prof : lister, voir une leçon et son QCM, importer une page HTML,
// modifier (titre et contenu), supprimer

// Le QCM d'une leçon (null si la leçon n'en a pas)
export type lessonExam = {
    exam_title : string,
    question_count : number
}

// La date de début d'une leçon dans une classe ("2026-12-12", ou null = disponible tout de suite)
export type lessonClassDate = {
    class_id : number,
    class_title : string,
    available_from : string | null
}

// Une leçon dans la liste du module
export type lessonItem = {
    lesson_id : number,
    lesson_title : string,
    summary : string | null,   // le début du contenu, en texte
    exam : lessonExam | null,
    dates : Array<lessonClassDate>   // une par classe du prof qui a ce module (vide si aucune classe)
}

export type moduleLessons = {
    module_id : number,
    module_title : string,
    lessons : Array<lessonItem>
}

// Une leçon avec tout son contenu HTML
export type lessonDetail = {
    lesson_id : number,
    lesson_title : string,
    lesson_content : string | null,
    module_id : number
}

// Le QCM d'une leçon, pour l'aperçu
export type examChoicePreview = {
    letter : string,      // A, B, C…
    text : string,
    correct : boolean
}

export type examQuestionPreview = {
    question : string,
    choices : Array<examChoicePreview>
}

export type lessonExamPreview = {
    exam_title : string,
    threshold : number,
    questions : Array<examQuestionPreview>
}

// title = le titre, content = le contenu HTML de la leçon (celui de la zone de texte)
type lessonForm = {
    title : string,
    content : string
}

// Ce que renvoient les fonctions de ce fichier :
// ok = true si le serveur a accepté, message = le message à afficher,
// field = le champ du formulaire en erreur ("title" ou "content"), datas = les données reçues
export type lessonResult<T> = {
    ok : boolean,
    message : string,
    field? : string,
    datas : T | null
}

const NETWORK_ERROR = "Impossible de joindre le serveur. Vérifiez votre connexion internet.";

// Utilisé seulement si le serveur n'a pas mis de message dans sa réponse
const DEFAULT_ERROR = "Une erreur est survenue.";

//POV Teacher

export async function listModuleLessons(moduleId : string | undefined): Promise<lessonResult<moduleLessons>> {
    try {
        const res = await fetch(`http://${API_URL}/api/lessons/module/${moduleId}`, {
            method: "GET",
            credentials: "include"
        })
        const result = await res.json();

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: null };
        }
        return { ok: true, message: "", datas: result.datas };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}

export async function getLesson(lessonId : number): Promise<lessonResult<lessonDetail>> {
    try {
        const res = await fetch(`http://${API_URL}/api/lessons/${lessonId}`, {
            method: "GET",
            credentials: "include"
        })
        const result = await res.json();

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: null };
        }
        return { ok: true, message: "", datas: result.datas };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}

export async function getLessonExam(lessonId : number): Promise<lessonResult<lessonExamPreview>> {
    try {
        const res = await fetch(`http://${API_URL}/api/lessons/${lessonId}/exam`, {
            method: "GET",
            credentials: "include"
        })
        const result = await res.json();

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: null };
        }
        return { ok: true, message: "", datas: result.datas };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}

// Importer une page HTML comme nouvelle leçon.
// content = le texte du fichier .html (lu par le navigateur), title = facultatif (sinon le <title> de la page)
export async function importLesson(moduleId : string | undefined, datas : { title : string, content : string }): Promise<lessonResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/lessons/module/${moduleId}`, {
            method: "POST",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify(datas)
        })
        const result = await res.json();

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, field: result.field, datas: null };
        }
        return { ok: true, message: result.message, datas: null };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}

export async function updateLesson(lessonId : number, datas : lessonForm): Promise<lessonResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/lessons/${lessonId}`, {
            method: "PUT",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify(datas)
        })
        const result = await res.json();

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, field: result.field, datas: null };
        }
        return { ok: true, message: result.message, datas: null };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}

export async function deleteLesson(lessonId : number): Promise<lessonResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/lessons/${lessonId}`, {
            method: "DELETE",
            credentials: "include"
        })
        const result = await res.json();

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: null };
        }
        return { ok: true, message: result.message, datas: null };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}
