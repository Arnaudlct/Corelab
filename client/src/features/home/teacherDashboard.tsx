import { useEffect, useState } from "react";
import { Link } from "react-router";
import { School, Users, BookOpen, Zap, ArrowRight, Loader2, Plus, Upload } from "lucide-react";
import { listClass, type classes } from "../../api/class";
import { fetchModules, type Module } from "../../api/modules";

// Le tableau de bord du prof (page d'accueil « / »).
// Des chiffres (mes classes, mes étudiants, mes modules), la liste de mes classes et des raccourcis.
// Tout vient des routes déjà utilisées par « Classes » et « Modules » : rien de nouveau côté serveur.

function plural(count : number, word : string) {
    return `${count} ${word}${count > 1 ? "s" : ""}`;
}

function TeacherDashboard() {
    const [myClasses, setMyClasses] = useState<Array<classes>>([]);
    const [modules, setModules] = useState<Array<Module>>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let cancelled = false;
        // Les deux listes en même temps : on attend les deux réponses
        Promise.all([listClass(), fetchModules()]).then(([classesResult, modulesResult]) => {
            if (cancelled) return;
            if (classesResult.ok) {
                setMyClasses(classesResult.datas);
            } else {
                setError(classesResult.message);
            }
            if (modulesResult.ok) {
                setModules(modulesResult.datas);
            } else {
                setError(modulesResult.message);
            }
            setLoading(false);
        });
        return () => { cancelled = true; };
    }, []);

    if (loading) {
        return <p className="dashboard__loading"><Loader2 className="spin" />Chargement du tableau de bord...</p>;
    }

    // Les inscriptions dans toutes mes classes (un étudiant inscrit dans deux classes compte deux fois)
    const studentCount = myClasses.reduce((total, myClass) => total + (myClass.student_count ?? 0), 0);

    // Les modules que j'ai créés (le prof voit aussi ceux des autres profs dans « Modules »)
    const myModules = modules.filter((module) => module.isOwner);

    return (
        <div className="dashboard">
            {error && <p role="alert" className="message message--error dashboard__wide">{error}</p>}

            {/* Les chiffres */}
            <div className="sideCard">
                <h2><School size={18} aria-hidden="true" />Mes classes</h2>
                <p className="sideCard__percent">{myClasses.length}</p>
                <Link to="/teacher/classes" className="dashboard__link">Gérer mes classes <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>

            <div className="sideCard">
                <h2><Users size={18} aria-hidden="true" />Mes étudiants</h2>
                <p className="sideCard__percent">{studentCount}</p>
                <p className="sideCard__hint">inscrits dans mes classes</p>
                <Link to="/teacher/students" className="dashboard__link">Voir les étudiants <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>

            <div className="sideCard">
                <h2><BookOpen size={18} aria-hidden="true" />Mes modules</h2>
                <p className="sideCard__percent">{myModules.length}</p>
                <p className="sideCard__hint">créés par moi · {plural(modules.length, "module")} sur la plateforme</p>
                <Link to="/teacher/modules" className="dashboard__link">Gérer les modules <ArrowRight size={16} aria-hidden="true" /></Link>
            </div>

            {/* Raccourcis vers les actions les plus courantes */}
            <div className="sideCard">
                <h2><Zap size={18} aria-hidden="true" />Raccourcis</h2>
                <div className="dashboard__shortcuts">
                    <Link to="/teacher/classes" className="btn btn-secondary"><Plus size={16} aria-hidden="true" />Créer une classe</Link>
                    <Link to="/teacher/students/importation" className="btn btn-secondary"><Upload size={16} aria-hidden="true" />Importer des étudiants</Link>
                    <Link to="/teacher/modules" className="btn btn-secondary"><Plus size={16} aria-hidden="true" />Créer un module</Link>
                </div>
            </div>

            {/* La liste de mes classes, avec leur nombre d'étudiants */}
            <div className="sideCard dashboard__wide">
                <h2><School size={18} aria-hidden="true" />Mes classes</h2>
                {myClasses.length === 0 ? (
                    <p className="sideCard__hint">Vous n'avez pas encore de classe.</p>
                ) : (
                    <ul className="dashboard__list">
                        {myClasses.map((myClass) => (
                            <li key={myClass.class_id}>
                                <div>
                                    <strong>{myClass.class_title}</strong>
                                    <span className="sideCard__hint">{plural(myClass.student_count ?? 0, "étudiant")}</span>
                                </div>
                                <Link to={`/teacher/classes/${myClass.class_id}`} className="dashboard__link">
                                    Ouvrir <ArrowRight size={16} aria-hidden="true" />
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}

export default TeacherDashboard;
