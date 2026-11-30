import { useEffect, useState } from "react";
import { getClassModuleResults, type classModuleResults } from "../../api/classResults";
import type { classModuleDetail } from "../../api/class";

// Résultats des étudiants d'une classe dans un module, affichés sur la page de la classe (côté prof).
// Le prof choisit un module de la classe ; le tableau montre en premier les étudiants qui ont le plus besoin d'aide
// (le tri est fait par le serveur : aucun QCM passé, puis la moyenne la plus basse).

// La couleur de la moyenne : rouge sous 20 %, orange de 20 à 50 %, vert au-dessus de 50 %
function averageColor(average : number) {
    if (average < 20) return "classResults__average--red";
    if (average <= 50) return "classResults__average--orange";
    return "classResults__average--green";
}

type ClassResultsProps = {
    classId : string | undefined,
    modules : Array<classModuleDetail>   // les modules attribués à la classe
}

function ClassResults({ classId, modules } : ClassResultsProps) {
    // Le module choisi dans la liste (0 : aucun module choisi)
    const [moduleId, setModuleId] = useState(0);
    const [results, setResults] = useState<classModuleResults | null>(null);
    const [error, setError] = useState("");

    // Le module affiché : celui choisi s'il est toujours dans la classe, sinon le premier de la classe
    const chosenStillInClass = modules.some((module) => module.module_id === moduleId);
    const shownModuleId = chosenStillInClass ? moduleId : (modules[0]?.module_id ?? 0);

    useEffect(() => {
        if (!shownModuleId) return;
        let cancelled = false;
        getClassModuleResults(classId, shownModuleId).then((result) => {
            if (cancelled) return;
            if (result.ok) {
                setResults(result.datas);
                setError("");
            } else {
                setResults(null);
                setError(result.message);
            }
        });
        return () => { cancelled = true; };
    }, [classId, shownModuleId]);

    if (modules.length === 0) {
        return (
            <section className="classResults">
                <h2>Résultats par module</h2>
                <p className="classResults__empty">Attribuez un module à la classe pour voir les résultats des étudiants.</p>
            </section>
        );
    }

    return (
        <section className="classResults">
            <div className="classResults__head">
                <h2>Résultats par module</h2>
                <select aria-label="Module" value={shownModuleId} onChange={(e) => setModuleId(Number(e.target.value))}>
                    {modules.map((module) => (
                        <option key={module.module_id} value={module.module_id}>{module.module_title}</option>
                    ))}
                </select>
            </div>
            <p className="classResults__hint">Les étudiants qui ont le plus besoin d'aide sont en haut du tableau.</p>

            {error && <p role="alert" className="message message--error">{error}</p>}

            {results && (
                <div className="table">
                    <table>
                        <thead>
                            <tr>
                                <th>Nom & prénom</th>
                                <th>Moyenne aux QCM</th>
                                <th>QCM ratés</th>
                                <th>Leçons validées</th>
                            </tr>
                        </thead>
                        <tbody>
                            {results.students.map((student) => (
                                <tr key={student.id}>
                                    <td>{student.name}</td>
                                    <td>
                                        {student.average === null
                                            ? <span className="classResults__none">Aucun QCM passé</span>
                                            : <span className={`classResults__average ${averageColor(student.average)}`}>{student.average} %</span>}
                                    </td>
                                    <td>{student.failed_attempts}</td>
                                    <td>{student.validated_lessons} / {results.lesson_count}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {results.students.length === 0 && <p className="classResults__empty">Aucun étudiant inscrit dans cette classe.</p>}
                </div>
            )}
        </section>
    );
}

export default ClassResults;
