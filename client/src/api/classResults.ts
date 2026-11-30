const API_URL = import.meta.env.VITE_API_SERVER;

// Fichier TEMPORAIRE : résultats des étudiants d'une classe dans un module, côté prof (voir server/src/features/class-results)

// Un étudiant de la classe, avec ses résultats dans le module
export type studentResult = {
    id : string,
    name : string,
    email : string,
    average : number | null,       // moyenne de ses meilleures notes aux QCM passés, en % (null : aucun QCM passé)
    failed_attempts : number,      // nombre de tentatives sous le seuil de réussite
    validated_lessons : number     // leçons terminées, avec leur QCM réussi s'il y en a un
}

export type classModuleResults = {
    module_title : string,
    lesson_count : number,
    exam_count : number,
    students : Array<studentResult>   // déjà triés : ceux qui ont le plus besoin d'aide en premier
}

// Ce que renvoient les fonctions de ce fichier :
// ok = true si le serveur a accepté, message = le message à afficher, datas = les données reçues
export type classResultsResult<T> = {
    ok : boolean,
    message : string,
    datas : T
}

const NETWORK_ERROR = "Impossible de joindre le serveur. Vérifiez votre connexion internet.";

// Utilisé seulement si le serveur n'a pas mis de message dans sa réponse
const DEFAULT_ERROR = "Une erreur est survenue.";

//POV Teacher

export async function getClassModuleResults(classId : string | undefined, moduleId : number): Promise<classResultsResult<classModuleResults | null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/class-results/class/${classId}/module/${moduleId}`, {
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
