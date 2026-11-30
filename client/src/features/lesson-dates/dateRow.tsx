import { useState } from "react";
import { createClassLessonDate, updateClassLessonDate, removeClassLessonDate } from "../../api/lessonDates";
import { CalendarDays, Loader2 } from "lucide-react";

// Une ligne « date de début » : la date d'une leçon pour une classe, avec son champ date et ses boutons.
// Utilisée dans le panneau « Dates de début » de la page des leçons du module : une ligne par classe.
// Chaque ligne garde sa propre date en cours de saisie.

// "2026-12-12" → "12 décembre 2026"
function frenchDate(value : string) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

type DateRowProps = {
    classId : number,
    lessonId : number,
    title : string,                    // le nom de la classe
    availableFrom : string | null,     // la date enregistrée ("2026-12-12"), ou null = disponible tout de suite
    onSaved : (message : string) => void
}

function DateRow({ classId, lessonId, title, availableFrom, onSaved } : DateRowProps) {
    const [date, setDate] = useState(availableFrom ?? "");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    // Ce que renvoie le serveur : le message de la page si c'est bon, sinon l'erreur sous la ligne
    function showResult(result : { ok : boolean, message : string }) {
        if (result.ok) {
            onSaved(result.message);
        } else {
            setError(result.message);
        }
    }

    // « Enregistrer » : la classe n'a pas encore de date → on la crée (POST), sinon on la change (PUT)
    async function save() {
        setSaving(true);
        setError("");
        let result;
        if (availableFrom) {
            result = await updateClassLessonDate(classId, lessonId, date);
        } else {
            result = await createClassLessonDate(classId, lessonId, date);
        }
        setSaving(false);
        showResult(result);
    }

    // « Retirer la date » : la leçon est disponible tout de suite
    async function remove() {
        setSaving(true);
        setError("");
        const result = await removeClassLessonDate(classId, lessonId);
        setSaving(false);
        showResult(result);
    }

    const inputId = `lesson-date-${classId}-${lessonId}`;

    return (
        <li className="teacherLesson lessonDate">
            <div className="teacherLesson__info">
                <h2>{title}</h2>
                {availableFrom
                    ? <span className="lessonStatus"><CalendarDays size={14} /> À partir du {frenchDate(availableFrom)}</span>
                    : <span className="lessonStatus lessonStatus--done">Disponible tout de suite</span>}
                {error && <p role="alert" className="message message--error">{error}</p>}
            </div>
            <div className="lessonDate__actions">
                <label htmlFor={inputId} className="srOnly">Date de début pour {title}</label>
                <input
                    id={inputId}
                    type="date"
                    className={error ? "is-invalid" : ""}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                />
                <button type="button" className="btn btn-primary" onClick={save} disabled={saving || !date || date === availableFrom}>
                    {saving ? <Loader2 className="spin" /> : "Enregistrer"}
                </button>
                {availableFrom && (
                    <button type="button" className="btn btn-secondary" onClick={remove} disabled={saving}>
                        Retirer la date
                    </button>
                )}
            </div>
        </li>
    );
}

export default DateRow;
