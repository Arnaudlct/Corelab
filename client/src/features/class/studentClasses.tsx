import Menu from "../../components/menu";
import { listStudentClass, type classes, type classModule } from "../../api/class";
import { useEffect, useState } from "react";
import { BookOpen, Folder, GraduationCap } from "lucide-react";

type LoadStatus = "loading" | "success" | "error";

// On affiche au plus 3 modules sur la carte, puis « +N » pour les autres
const MAX_MODULES = 3;

function ModuleList({ modules }: { modules: Array<classModule> }) {
    if (modules.length === 0) {
        return <span>Aucun module pour le moment</span>;
    }
    const others = modules.length - MAX_MODULES;
    return (
        <ul className="classCard__modules">
            {modules.slice(0, MAX_MODULES).map((module) => (
                <li key={module.module_id} title={module.module_title}>{module.module_title}</li>
            ))}
            {others > 0 && <li className="classCard__more">+{others}</li>}
        </ul>
    );
}

function ClassCardSkeleton() {
    return (
        <div className="classCard classCard--skeleton" aria-hidden="true">
            <div className="skeleton-line skeleton-avatar" />
            <div className="skeleton-line skeleton-title" />
            <div className="skeleton-line" />
            <div className="skeleton-line skeleton-short" />
        </div>
    );
}

function StudentClasses() {
    const [myClass, setclass] = useState<Array<classes>>([]);
    const [status, setStatus] = useState<LoadStatus>("loading");
    const [error, setError] = useState("");
    const [refresh, setRefresh] = useState(0);

    useEffect(() => {
        document.title = `Corelab | Mes classes`;
    }, []);

    useEffect(() => {
        let cancelled = false;
        listStudentClass().then((result) => {
            if (cancelled) return;
            if (result.ok) {
                setclass(result.datas);
                setStatus("success");
            } else {
                setError(result.message);
                setStatus("error");
            }
        });
        return () => { cancelled = true; };
    }, [refresh]);

    function renderCards() {
        if (status === "loading") {
            return (
                <div className="gridContent" aria-busy="true">
                    {[0, 1, 2].map((i) => <ClassCardSkeleton key={i} />)}
                </div>
            );
        }

        if (status === "error") {
            return (
                <div className="gridState gridState--error" role="alert">
                    <h2>Oups, une erreur est survenue</h2>
                    <p>{error}</p>
                    <button className="btn btn-primary" onClick={() => { setStatus("loading"); setRefresh((r) => r + 1); }}>Réessayer</button>
                </div>
            );
        }

        if (myClass.length === 0) {
            return (
                <div className="gridState">
                    <h2>Aucune classe pour le moment</h2>
                    <p>Vous n'êtes inscrit(e) dans aucune classe. Votre professeur vous y ajoutera.</p>
                </div>
            );
        }

        // Pas encore de page pour une classe côté étudiant : la carte n'est pas cliquable
        return (
            <div className="gridContent">
                {myClass.map((data) => (
                    <div className="classCard classCard--static" key={data.class_id}>
                        <div className="classCard__top">
                            <span className="classCard__avatar" aria-hidden="true"><Folder size={22} /></span>
                        </div>
                        <h2 className="classCard__title" title={data.class_title}>{data.class_title}</h2>
                        {data.teacher_name && (
                            <p className="classCard__teacher">
                                <GraduationCap size={16} aria-hidden="true" />
                                <span>Prof : <strong>{data.teacher_name}</strong></span>
                            </p>
                        )}
                        {data.description
                            ? <p className="classCard__desc" title={data.description}>{data.description}</p>
                            : <p className="classCard__desc classCard__desc--empty">Aucune description</p>}
                        <div className="classCard__footer">
                            <BookOpen size={16} aria-hidden="true" />
                            <ModuleList modules={data.modules ?? []} />
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="page">
            <Menu />
            <div className="rightBloc">
                <div className="leftContent">
                    <div className="Title">
                        <h1>Mes classes</h1>
                    </div>
                    <div className="principalContent">
                        {renderCards()}
                    </div>
                </div>
            </div>
        </div>
    )
}

export default StudentClasses;
