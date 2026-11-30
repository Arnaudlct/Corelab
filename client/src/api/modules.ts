const API_URL = import.meta.env.VITE_API_SERVER;

// Modules, côté prof : lister, créer, modifier, supprimer (voir server/src/features/modules).
// Le serveur des modules renvoie ses erreurs dans "error", et les erreurs du formulaire dans "fields".

export type Module = {
    id : number,
    title : string,
    description : string | null,
    authorId : string,
    isOwner : boolean     // true si le module a été créé par le prof connecté
}

export type ModuleInput = {
    title : string,
    description : string
}

// Ce que renvoient les fonctions de ce fichier :
// ok = true si le serveur a accepté, message = le message à afficher, datas = les données reçues,
// fields = les erreurs du formulaire par champ ({ title: "Le titre est obligatoire" }), vide sinon
export type moduleResult<T> = {
    ok : boolean,
    message : string,
    datas : T,
    fields : Record<string, string>
}

const NETWORK_ERROR = "Impossible de joindre le serveur. Vérifiez votre connexion internet.";

// Utilisé seulement si le serveur n'a pas mis de message dans sa réponse
const DEFAULT_ERROR = "Une erreur est survenue.";

//POV Teacher

// Tous les modules de la plateforme
export async function fetchModules(): Promise<moduleResult<Array<Module>>> {
    try {
        const res = await fetch(`http://${API_URL}/api/modules`, {
            method: "GET",
            credentials: "include"
        });
        const result = await res.json();

        if (!res.ok) {
            return { ok: false, message: result.error ?? DEFAULT_ERROR, datas: [], fields: {} };
        }
        return { ok: true, message: "", datas: result, fields: {} };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: [], fields: {} };
    }
}

// Créer un module : le serveur renvoie le module créé
export async function createModule(input : ModuleInput): Promise<moduleResult<Module | null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/modules`, {
            method: "POST",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify(input)
        });
        const result = await res.json();

        if (!res.ok) {
            return { ok: false, message: result.error ?? DEFAULT_ERROR, datas: null, fields: result.fields ?? {} };
        }
        return { ok: true, message: "", datas: result, fields: {} };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null, fields: {} };
    }
}

// Modifier le titre et la description d'un module : le serveur renvoie le module modifié
export async function updateModule(id : number, input : ModuleInput): Promise<moduleResult<Module | null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/modules/${id}`, {
            method: "PUT",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify(input)
        });
        const result = await res.json();

        if (!res.ok) {
            return { ok: false, message: result.error ?? DEFAULT_ERROR, datas: null, fields: result.fields ?? {} };
        }
        return { ok: true, message: "", datas: result, fields: {} };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null, fields: {} };
    }
}

// Supprimer un module
export async function deleteModule(id : number): Promise<moduleResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/modules/${id}`, {
            method: "DELETE",
            credentials: "include"
        });

        // Succès : le serveur répond 204, sans contenu, donc rien à lire
        if (res.ok) {
            return { ok: true, message: "", datas: null, fields: {} };
        }
        const result = await res.json();
        return { ok: false, message: result.error ?? DEFAULT_ERROR, datas: null, fields: {} };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null, fields: {} };
    }
}
