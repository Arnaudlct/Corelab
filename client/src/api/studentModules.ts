const API_URL = import.meta.env.VITE_API_SERVER;

// Vue étudiant : « Mes modules » (les modules de ses classes, avec leurs leçons)

// Ce que renvoient les fonctions de ce fichier :
// ok = true si le serveur a accepté, message = le message à afficher, datas = les données reçues
export type studentModulesResult<T> = {
    ok : boolean,
    message : string,
    datas : T
}

const NETWORK_ERROR = "Impossible de joindre le serveur. Vérifiez votre connexion internet.";

// Utilisé seulement si le serveur n'a pas mis de message dans sa réponse
const DEFAULT_ERROR = "Une erreur est survenue.";

// Une leçon d'un module
export type moduleLesson = {
    lesson_id : number,
    lesson_title : string,
    completed : boolean,     // true si l'étudiant a déjà terminé la leçon
    has_exam : boolean,      // true si la leçon a un QCM
    exam_passed : boolean,   // true si l'étudiant a réussi ce QCM
    exam_failed : boolean,   // true s'il a passé le QCM sans le réussir (pas encore réussi)
    available_from : string | null,   // la date d'ouverture ("2026-12-12") si la leçon n'est pas encore ouverte, sinon null
    unlocked : boolean,      // false avant la date d'ouverture, ou tant que les leçons d'avant (et leurs QCM) ne sont pas validées
    summary : string | null  // résumé : le début du contenu de la leçon, en texte
}

// Un module de l'étudiant, avec ses leçons
export type studentModule = {
    module_id : number,
    module_title : string,
    description : string | null,
    lessons : Array<moduleLesson>
}

export async function listStudentModules() {
    try {
        const res = await fetch(`http://${API_URL}/api/student/modules/list`, {
            method: "GET",
            credentials: "include"
        });
        const result = await res.json()

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: [] };
        }
        return { ok: true, message: "", datas: result.datas };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: [] };
    }
}

// Le QCM d'une leçon, vu par l'étudiant : pas les questions, juste ce qu'il faut savoir avant de le passer
export type studentLessonExam = {
    exam_title : string,
    question_count : number,
    threshold : number,      // seuil de réussite, en %
    min_correct : number     // nombre de bonnes réponses pour réussir
}

// Une leçon à lire, avec sa place dans le module
export type studentLesson = {
    lesson_id : number,
    lesson_title : string,
    lesson_content : string | null,   // le cours, en HTML
    module_id : number,
    module_title : string,
    position : number,                // ex : 2 (deuxième leçon du module)
    total : number,                   // nombre de leçons du module
    previous : { lesson_id : number, lesson_title : string } | null,
    next : { lesson_id : number, lesson_title : string, available_from : string | null } | null,
    completed : boolean,
    exam_passed : boolean,
    exam_failed : boolean,   // true s'il a passé le QCM sans le réussir (pas encore réussi)
    exam : studentLessonExam | null   // null si la leçon n'a pas de QCM
}

// "2026-12-12" → "12 décembre 2026"
export function frenchDate(value : string) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

// Une leçon est validée si elle est terminée et que son QCM (s'il y en a un) est réussi.
// C'est ce qui débloque la leçon suivante.
export function isLessonValidated(lesson : { completed : boolean, exam_passed : boolean }, hasExam : boolean) {
    return lesson.completed && (!hasExam || lesson.exam_passed);
}

export async function getStudentLesson(lessonId : string | undefined): Promise<studentModulesResult<studentLesson | null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/student/modules/lesson/${lessonId}`, {
            method: "GET",
            credentials: "include"
        });
        const result = await res.json()

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: null };
        }
        return { ok: true, message: "", datas: result.datas };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}

export async function completeLesson(lessonId : number): Promise<studentModulesResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/student/modules/lesson/${lessonId}/complete`, {
            method: "POST",
            credentials: "include"
        });
        const result = await res.json()

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: null };
        }
        return { ok: true, message: result.message, datas: null };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}

// Le QCM à passer : les questions et leurs choix (sans les bonnes réponses)
export type examChoice = {
    choice_id : number,
    letter : string,
    text : string
}

export type examQuestion = {
    question_id : number,
    question : string,
    choices : Array<examChoice>
}

export type studentExam = {
    exam_title : string,
    threshold : number,
    min_correct : number,
    questions : Array<examQuestion>
}

// Le résultat renvoyé par le serveur après correction
export type examResult = {
    score : number,
    threshold : number,
    passed : boolean,
    correct_count : number,
    question_count : number
}

export async function getStudentExam(lessonId : string | undefined): Promise<studentModulesResult<studentExam | null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/student/modules/lesson/${lessonId}/exam`, {
            method: "GET",
            credentials: "include"
        });
        const result = await res.json()

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: null };
        }
        return { ok: true, message: "", datas: result.datas };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}

// answers : pour chaque question (son id), les ids des choix cochés. Ex : { 12: [45, 46], 13: [50] }
export async function submitStudentExam(lessonId : string | undefined, answers : Record<number, Array<number>>): Promise<studentModulesResult<examResult | null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/student/modules/lesson/${lessonId}/exam`, {
            method: "POST",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify({ answers })
        })
        const result = await res.json()

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: null };
        }
        return { ok: true, message: result.message, datas: result.datas };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}
