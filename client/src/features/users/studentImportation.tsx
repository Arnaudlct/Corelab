import Menu from "../../components/menu";
import Papa from "papaparse";
import { useState, useEffect, useRef } from "react";
import type { importStudent, importRowResult } from "../../api/user";
import { studentImportation } from "../../api/user";
import { FileUp, Download, FileSpreadsheet, X, Loader2 } from "lucide-react";

const STATUS_LABEL: Record<importRowResult["status"], string> = {
    created: "Importé",
    exists: "Déjà inscrit",
    invalid: "Invalide",
    error: "Erreur",
};

function StudentImportation() {
    const [datas, setData] = useState<Array<importStudent>>([]);
    const [fileName, setFileName] = useState("");
    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState<"success" | "error">("success");
    const [results, setResults] = useState<Array<importRowResult>>([]);
    const [importing, setImporting] = useState(false);
    const [dragging, setDragging] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        document.title = `Corelab | Import`
    }, [])

    function readFile(file: File | undefined) {
        if (!file) return;

        setMessage("");
        setResults([]);
        setFileName(file.name);

        Papa.parse<importStudent>(file, {
            header: true,
            skipEmptyLines: true,
            // "Name", " email " -> "name", "email"
            transformHeader: (header) => header.trim().toLowerCase(),
            complete: (result) => {
                if (result.data.length === 0) {
                    // le fichier n'arrive jamais au serveur : ce message est le seul choisi par le front
                    setData([]);
                    setMessage("Ce fichier est vide ou n'est pas un fichier CSV.");
                    setMessageType("error");
                    return;
                }
                setData(result.data);
            },
        })
    }

    function removeFile() {
        setData([]);
        setFileName("");
        setMessage("");
        setResults([]);
        if (inputRef.current) inputRef.current.value = "";
    }

    function onDrop(e: React.DragEvent<HTMLLabelElement>) {
        e.preventDefault();
        setDragging(false);
        readFile(e.dataTransfer.files[0]);
    }

    async function onClickImport() {
        setImporting(true);
        const result = await studentImportation(datas);
        setImporting(false);

        setMessage(result.message);
        setMessageType(result.ok ? "success" : "error");
        setResults(result.datas);
    }

    const count = (status: importRowResult["status"]) => results.filter((row) => row.status === status).length;

    return (
        <div className="page">
            <Menu />
            <div className="rightBloc">
                <div className="importContent">
                    <div className="importTitle">
                        <div>
                            <h1>Importation des étudiants</h1>
                            <p className="importSubtitle">Créez plusieurs comptes étudiants en une fois à partir d'un fichier CSV.</p>
                        </div>
                        <a href="/studentImportationExemple.csv" download><Download />Télécharger le modèle .csv</a>
                    </div>

                    <div className="principalContent importBody">
                        {!fileName ? (
                            <label
                                htmlFor="csvfile"
                                className={`dropZone ${dragging ? "dropZone--active" : ""}`}
                                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                                onDragLeave={() => setDragging(false)}
                                onDrop={onDrop}
                            >
                                <FileSpreadsheet size={40} />
                                <span className="dropZone__title">Glissez votre fichier CSV ici</span>
                                <span className="dropZone__hint">ou cliquez pour le choisir</span>
                                <span className="dropZone__hint">Colonnes attendues : <code>name</code>, <code>email</code></span>
                            </label>
                        ) : (
                            <div className="fileCard">
                                <FileSpreadsheet size={28} />
                                <div className="fileCard__info">
                                    <strong>{fileName}</strong>
                                    <span>{datas.length} étudiant{datas.length > 1 ? "s" : ""} trouvé{datas.length > 1 ? "s" : ""}</span>
                                </div>
                                <button type="button" className="btn btn-cancel" onClick={removeFile} aria-label="Retirer le fichier" disabled={importing}><X /></button>
                                <button type="button" className="btn btn-primary" onClick={onClickImport} disabled={datas.length === 0 || importing || results.length > 0}>
                                    {importing ? <><Loader2 className="spin" />Import en cours...</> : <><FileUp />Importer</>}
                                </button>
                            </div>
                        )}
                        <input ref={inputRef} type="file" name="csvfile" id="csvfile" accept=".csv,text/csv" hidden onChange={(e) => readFile(e.target.files?.[0])} />

                        {message && <p role="alert" className={`message message--${messageType}`}>{message}</p>}

                        {results.length > 0 && (
                            <div className="importSummary">
                                <span className="badge badge--created">{count("created")} importé(s)</span>
                                <span className="badge badge--exists">{count("exists")} déjà inscrit(s)</span>
                                <span className="badge badge--invalid">{count("invalid") + count("error")} en erreur</span>
                            </div>
                        )}

                        {results.length > 0 ? (
                            <div className="table">
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Ligne</th>
                                            <th>Nom</th>
                                            <th>Email</th>
                                            <th>Statut</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {results.map((row) => (
                                            <tr key={row.line}>
                                                <td>{row.line}</td>
                                                <td>{row.name || "—"}</td>
                                                <td>{row.email || "—"}</td>
                                                <td>
                                                    <span className={`badge badge--${row.status}`}>{STATUS_LABEL[row.status]}</span>
                                                    {row.status !== "created" && <span className="rowMessage">{row.message}</span>}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : datas.length > 0 && (
                            <div className="table">
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Ligne</th>
                                            <th>Nom</th>
                                            <th>Email</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {datas.map((data, index) => (
                                            <tr key={index}>
                                                <td>{index + 2}</td>
                                                <td>{data.name || "—"}</td>
                                                <td>{data.email || "—"}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default StudentImportation;
