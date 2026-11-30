const API_URL = import.meta.env.VITE_API_SERVER;

type dataType = {
    name : string
    email : string,
}

export type studentType = {
    id: string,
    name : string,
    email : string,
    createdAt : string,
    updatedAt : string
}


// Ce que renvoie l'ajout d'un étudiant :
// field = le champ concerné par l'erreur ("name" ou "email"), choisi par le serveur
export type registrationResult = {
    ok : boolean,
    message : string,
    field? : string
}

//Function for student
export async function listStudent(): Promise<Array<studentType>> {
    try {
        const res = await fetch(`http://${API_URL}/api/students/list`, {
            method: "GET",
            credentials : "include"
        })
        const datas = await res.json();
        return res.ok ? datas.data ?? [] : [];
    } catch {
        return [];
    }
}

export async function studentRegistration(data : dataType): Promise<registrationResult> {
    try {
        const res = await fetch(`http://${API_URL}/api/students/inscription`, {
            method: "POST",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body : JSON.stringify(data)
        })
        const result = await res.json();

        if (!res.ok) {
            // le serveur a répondu une erreur : on garde son message et le champ concerné
            return { ok: false, message: result.message ?? "Une erreur est survenue.", field: result.field };
        }
        return { ok: true, message: result.message };
    } catch {
        // le serveur n'a pas répondu du tout
        return { ok: false, message: "Impossible de joindre le serveur. Vérifiez votre connexion internet." };
    }
}

// Une ligne du fichier CSV, telle que lue par Papa.parse
export type importStudent = {
    name : string,
    email : string
}

// Le résultat d'une ligne, renvoyé par le serveur
export type importRowResult = {
    line : number,
    name : string,
    email : string,
    status : "created" | "exists" | "invalid" | "error",
    message : string
}

export type importResult = {
    ok : boolean,
    message : string,
    datas : Array<importRowResult>
}

export async function studentImportation(datas : Array<importStudent>): Promise<importResult> {
    try {
        const res = await fetch(`http://${API_URL}/api/students/import`, {
            method: "POST",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body : JSON.stringify(datas)
        })
        const result = await res.json();

        if (!res.ok) {
            // le serveur a répondu une erreur : on garde son message
            return { ok: false, message: result.message ?? "Une erreur est survenue.", datas: [] };
        }
        return { ok: true, message: result.message, datas: result.datas ?? [] };
    } catch {
        // le serveur n'a pas répondu du tout
        return { ok: false, message: "Impossible de joindre le serveur. Vérifiez votre connexion internet.", datas: [] };
    }
}

//function for teacher

export async function listTeacher() {
    const res = await fetch(`http://${API_URL}/api/teachers/list`, {
        method: "GET",
        credentials: "include"
    });
    const datas = await res.json();
    return datas.data
}