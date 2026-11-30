import type { studentType } from "./user";

const API_URL = import.meta.env.VITE_API_SERVER;

export type classes = {
    class_id : number,
    class_title : string,
    description : string,
    student_count? : number,              // vue prof : nombre d'étudiants inscrits
    modules? : Array<classModule>,        // vue étudiant : modules de la classe
    teacher_name? : string                // vue étudiant : nom du prof de la classe
}

export type classModule = {
    module_id : number,
    module_title : string
}

type myClass = {
    title : string,
    description : string
}

export type classModuleDetail = {
    module_id : number,
    module_title : string,
    description : string | null
}

// Ce que renvoient toutes les fonctions de ce fichier :
// ok = true si le serveur a accepté, message = le message à afficher, datas = les données reçues
export type classResult<T> = {
    ok : boolean,
    message : string,
    datas : T
}

const NETWORK_ERROR = "Impossible de joindre le serveur. Vérifiez votre connexion internet.";

// Utilisé seulement si le serveur n'a pas mis de message dans sa réponse
const DEFAULT_ERROR = "Une erreur est survenue.";

//POV Teacher

export async function listClass(): Promise<classResult<Array<classes>>> {
    try {
        const res = await fetch(`http://${API_URL}/api/class/Management/list`, {
            method: "GET",
            credentials: "include",
        })
        const result = await res.json()

        if (!res.ok) {
            // le serveur a répondu une erreur : on garde son message
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: [] };
        }
        return { ok: true, message: "", datas: result.datas };
    } catch {
        // le serveur n'a pas répondu du tout
        return { ok: false, message: NETWORK_ERROR, datas: [] };
    }
}

export async function createClass(datas: myClass): Promise<classResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/class/Management/creation`, {
            method: "POST",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify(datas)
        })
        const result = await res.json()

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: null };
        }
        return { ok: true, message: result.message, datas: null };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}

export async function getIndividualClass(class_id : string | undefined): Promise<classResult<Array<classes>>> {
    try {
        const res = await fetch(`http://${API_URL}/api/class/Management/list/${class_id}`, {
            method: "GET",
            credentials: "include"
        })
        const result = await res.json();

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: [] };
        }
        return { ok: true, message: "", datas: result.datas };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: [] };
    }
}

export async function classStudentInscription(idStudent: string, class_id: string | undefined): Promise<classResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/class/Management/studentregistration`, {
            method: "POST",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify({idStudent, class_id})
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

export async function getListStudentClass(class_id: string | undefined): Promise<classResult<Array<studentType>>> {
    try {
        const res = await fetch(`http://${API_URL}/api/class/Management/listStudent/${class_id}`, {
            method: "GET",
            credentials: "include"
        })
        const result = await res.json();

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: [] };
        }
        return { ok: true, message: "", datas: result.datas };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: [] };
    }
}

export async function deleteStudentFromClass(class_id: string | undefined, idStudent: string): Promise<classResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/class/Management/delete`, {
            method: "DELETE",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify({class_id, idStudent})
        })
        const result = await res.json()

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: null };
        }
        return { ok: true, message: result.message, datas: null };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}

export async function modifyClass(class_id: string | undefined, datas : myClass): Promise<classResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/class/Management/modify/${class_id}`, {
            method: "PUT",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify(datas)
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

// Modules d'une classe

export async function getListModuleClass(class_id: string | undefined): Promise<classResult<Array<classModuleDetail>>> {
    try {
        const res = await fetch(`http://${API_URL}/api/class/Management/listModule/${class_id}`, {
            method: "GET",
            credentials: "include"
        })
        const result = await res.json();

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: [] };
        }
        return { ok: true, message: "", datas: result.datas };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: [] };
    }
}

export async function addModuleToClass(class_id: string | undefined, module_id: string): Promise<classResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/class/Management/moduleregistration`, {
            method: "POST",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify({class_id, module_id})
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

export async function deleteModuleFromClass(class_id: string | undefined, module_id: number): Promise<classResult<null>> {
    try {
        const res = await fetch(`http://${API_URL}/api/class/Management/deleteModule`, {
            method: "DELETE",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify({class_id, module_id})
        })
        const result = await res.json()

        if (!res.ok) {
            return { ok: false, message: result.message ?? DEFAULT_ERROR, datas: null };
        }
        return { ok: true, message: result.message, datas: null };
    } catch {
        return { ok: false, message: NETWORK_ERROR, datas: null };
    }
}

//POV Student

export async function listStudentClass(): Promise<classResult<Array<classes>>> {
    try {
        const res = await fetch(`http://${API_URL}/api/class/Management/student/list`, {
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
