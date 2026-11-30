const API_URL = import.meta.env.VITE_API_SERVER;

// Une ligne du fichier CSV, telle que lue par Papa.parse : { question, a, b, ..., reponses },
// avec en plus "line" : son vrai numéro de ligne dans le fichier (pour les messages du serveur)
export type examRow = Record<string, string>

// Le résultat d'une ligne, renvoyé par le serveur
export type examRowResult = {
    line : number,
    question : string,
    status : "valid" | "imported" | "duplicate" | "invalid",
    message : string
}

type examForm = {
    title : string,
    threshold : string,
    questions : Array<examRow>
}

export type examImportResult = {
    ok : boolean,
    message : string,
    datas : Array<examRowResult>
}

//POV Teacher

export async function examImportation(lessonId : number, datas : examForm): Promise<examImportResult> {
    try {
        const res = await fetch(`http://${API_URL}/api/exam-import/lessons/${lessonId}`, {
            method: "POST",
            credentials: "include",
            headers: {
                "content-type" : "application/json"
            },
            body: JSON.stringify(datas)
        })
        const result = await res.json();

        if (!res.ok) {
            // le serveur a répondu une erreur : on garde son message (et le résultat des lignes s'il y en a)
            return { ok: false, message: result.message ?? "Une erreur est survenue.", datas: result.datas ?? [] };
        }
        return { ok: true, message: result.message, datas: result.datas ?? [] };
    } catch {
        // le serveur n'a pas répondu du tout
        return { ok: false, message: "Impossible de joindre le serveur. Vérifiez votre connexion internet.", datas: [] };
    }
}
