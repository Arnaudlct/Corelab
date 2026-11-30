import Papa from "papaparse";
import { useState, useRef } from "react";
import type { examRow, examRowResult } from "../../api/exam";
import { examImportation } from "../../api/exam";
import { FileUp, Download, Loader2 } from "lucide-react";

// Import d'un QCM dans une leçon, affiché dans un panneau latéral de la page des leçons d'un module.
// Le traitement est le même que l'import des étudiants :
// 1. le fichier est lu ici avec Papa.parse et ses questions s'affichent en aperçu
//    (si Papa.parse trouve un problème dans le fichier, on le montre et l'import est bloqué)
// 2. « Importer » envoie les lignes au serveur, qui vérifie chaque ligne :
//    tout ou rien, une seule ligne invalide et rien n'est enregistré

const STATUS_LABEL: Record<examRowResult["status"], string> = {
    valid: "Valide",
    imported: "Importée",
    duplicate: "En double",
    invalid: "Invalide",
};

const LETTERS = ["a", "b", "c", "d", "e", "f", "g", "h"];

// Problèmes de lecture que Papa.parse peut trouver dans le fichier.
// Le fichier n'arrive pas au serveur dans ce cas : ces messages sont choisis par le front.
const PARSE_ERRORS: Record<string, string> = {
    MissingQuotes: "Un guillemet est ouvert mais jamais refermé.",
    InvalidQuotes: "Des guillemets sont mal placés.",
    TooManyFields: "Cette ligne a plus de colonnes que l'en-tête.",
    TooFewFields: "Il manque des colonnes sur cette ligne.",
    UndetectableDelimiter: "Séparateur introuvable : les colonnes doivent être séparées par ; ou ,.",
};

type parseProblem = {
    line : number,
    message : string
}

// lessonId : la leçon qui reçoit le QCM
// onImported : appelée après un import réussi (par exemple pour recharger la liste des leçons)
type ExamImportProps = {
    lessonId : number,
    onImported? : () => void
}

// Excel enregistre souvent ses CSV en Windows-1252 : on tente l'UTF-8, sinon on lit en Windows-1252
async function readFileText(file : File) {
    const bytes = await file.arrayBuffer();
    try {
        return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
        return new TextDecoder("windows-1252").decode(bytes);
    }
}

// Les choix remplis d'une ligne, avec leur lettre et s'ils sont dans la colonne « reponses ».
// Même règle que le serveur : « A », « A,C », « A+C », « A C » ou « ac ».
// Si la colonne contient autre chose (ex : « Paris ») ou une lettre sans choix, aucun choix n'est en vert.
function questionChoices(row : examRow) {
    const filled = LETTERS.filter((letter) => (row[letter] ?? "").trim() !== "");
    const answers = (row.reponses ?? row.reponse ?? "").toLowerCase().replace(/[\s,;+/]/g, "");
    const validAnswers = answers !== "" && [...answers].every((letter) => filled.includes(letter));

    return filled.map((letter) => ({
        letter: letter.toUpperCase(),
        text: row[letter]!.trim(),
        correct: validAnswers && answers.includes(letter),
    }));
}

function ExamImport({ lessonId, onImported } : ExamImportProps) {
    const [datas, setData] = useState<Array<examRow>>([]);
    const [fileName, setFileName] = useState("");
    const [title, setTitle] = useState("");
    const [threshold, setThreshold] = useState("");
    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState<"success" | "error">("success");
    const [results, setResults] = useState<Array<examRowResult>>([]);
    const [problems, setProblems] = useState<Array<parseProblem>>([]);
    const [importing, setImporting] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    async function onChangeCSVFile(e : React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        // On vide le sélecteur : choisir à nouveau le même fichier (corrigé) relancera la lecture
        e.target.value = "";
        if (!file) return;

        setFileName(file.name);
        setMessage("");
        setResults([]);
        setProblems([]);
        if (!title) setTitle(file.name.replace(/\.csv$/i, ""));

        // Les lignes vides sont gardées ici pour connaître le vrai numéro de chaque ligne
        const result = Papa.parse<examRow>(await readFileText(file), {
            header: true,
            // "Réponses " -> "reponses", "A" -> "a"
            transformHeader: (header) => header.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""),
        });

        // Vrai numéro de ligne dans le fichier = index + 2 (la ligne 1 est l'en-tête)
        const isEmpty = (row : examRow) => Object.values(row).every((value) => String(value ?? "").trim() === "");
        const emptyIndexes = new Set(result.data.flatMap((row, index) => isEmpty(row) ? [index] : []));

        // Puis on retire les lignes vides, en gardant le numéro de chaque ligne restante
        const rows = result.data
            .map((row, index) => ({ ...row, line: String(index + 2) }))
            .filter((_row, index) => !emptyIndexes.has(index));

        if (rows.length === 0) {
            // le fichier n'arrive jamais au serveur : ce message est choisi par le front
            setData([]);
            setMessage("Ce fichier est vide ou n'est pas un fichier CSV.");
            setMessageType("error");
            return;
        }
        setData(rows);

        // Problèmes de lecture, sauf ceux des lignes vides (« il manque des colonnes » sur une ligne vide n'est pas grave)
        setProblems(result.errors
            .filter((error) => error.row === undefined || !emptyIndexes.has(error.row))
            .map((error) => ({
                line: error.row !== undefined ? error.row + 2 : 1,
                message: PARSE_ERRORS[error.code] ?? error.message,
            })));
    }

    function removeFile() {
        setData([]);
        setFileName("");
        setProblems([]);
        setMessage("");
        setResults([]);
        if (inputRef.current) inputRef.current.value = "";
    }

    async function onClickImport(e : React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setImporting(true);
        const result = await examImportation(lessonId, { title, threshold, questions: datas });
        setImporting(false);

        setMessage(result.message);
        setMessageType(result.ok ? "success" : "error");
        setResults(result.datas);
        if (result.ok && onImported) onImported();
    }

    // Les lignes à montrer au professeur : invalides (bloquent l'import) et en double (ignorées)
    const notImported = results.filter((row) => row.status === "invalid" || row.status === "duplicate");

    return (
        <section className="exam-import">
            <form className="form" onSubmit={onClickImport}>
                <div className="field">
                    <label htmlFor="exam-file">Fichier CSV</label>
                    <input ref={inputRef} id="exam-file" type="file" accept=".csv,text/csv" disabled={importing} onChange={onChangeCSVFile} />
                    {fileName && <span className="muted">Fichier choisi : {fileName}</span>}
                    <a className="hint" href="/modele-qcm.csv" download><Download size={14} />Télécharger le modèle CSV</a>
                </div>
                <div className="row">
                    <div className="field grow">
                        <label htmlFor="exam-title">Titre de l'examen</label>
                        <input id="exam-title" type="text" maxLength={200} disabled={importing} value={title} onChange={(e) => setTitle(e.target.value)} />
                    </div>
                    <div className="field">
                        <label htmlFor="exam-threshold">Seuil de réussite (%)</label>
                        <input id="exam-threshold" type="number" min={0} max={100} disabled={importing} value={threshold} onChange={(e) => setThreshold(e.target.value)} />
                    </div>
                </div>
                <div className="actions">
                    <button type="submit" className="primary" disabled={datas.length === 0 || problems.length > 0 || importing || results.length > 0}>
                        {importing ? <><Loader2 className="spin" size={16} />Import en cours...</> : <><FileUp size={16} />Importer</>}
                    </button>
                    {datas.length > 0 && <button type="button" onClick={removeFile} disabled={importing}>Retirer le fichier</button>}
                    {datas.length === 0 && <span className="muted">Choisis un fichier pour commencer.</span>}
                </div>
            </form>

            {message && (
                <div className="result" role="alert">
                    <p className={`banner ${messageType === "success" ? "ok" : "error"}`}>{message}</p>
                    {notImported.length > 0 && (
                        <ul className="errors">
                            {notImported.map((row) => (
                                <li key={row.line} className={row.status === "duplicate" ? "warning" : ""}>
                                    <span className="where">Ligne {row.line} · {STATUS_LABEL[row.status]}</span>
                                    <span>{row.message}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}

            {datas.length > 0 && results.length === 0 && (
                <div className="result">
                    <p className="muted">Aperçu : {datas.length} question{datas.length > 1 ? "s" : ""} trouvée{datas.length > 1 ? "s" : ""} dans le fichier.</p>
                    {problems.length > 0 && (
                        <div role="alert">
                            <p className="banner error">Le fichier est mal formé : corrige ces lignes avant d'importer.</p>
                            <ul className="errors">
                                {problems.map((problem, i) => (
                                    <li key={i}><span className="where">Ligne {problem.line}</span><span>{problem.message}</span></li>
                                ))}
                            </ul>
                        </div>
                    )}
                    <ol className="questions">
                        {datas.map((row, i) => {
                            const choices = questionChoices(row);
                            return (
                                <li key={i} className="question">
                                    <div className="question-head">
                                        <span className="q-num">Ligne {row.line}</span>
                                        <span className="q-text">{row.question || "—"}</span>
                                        {choices.filter((c) => c.correct).length > 1 && <span className="badge">Réponses multiples</span>}
                                    </div>
                                    <ul className="choices">
                                        {choices.map((c) => (
                                            <li key={c.letter} className={c.correct ? "choice correct" : "choice"}>
                                                <span className="letter">{c.letter}</span>
                                                <span className="choice-text">{c.text}</span>
                                                {c.correct && <span className="tag">bonne réponse</span>}
                                            </li>
                                        ))}
                                    </ul>
                                </li>
                            );
                        })}
                    </ol>
                </div>
            )}
        </section>
    )
}

export default ExamImport;
