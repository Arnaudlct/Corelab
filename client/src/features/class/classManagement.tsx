import { useEffect, useState } from "react";
import Menu from "../../components/menu";
import { Link } from "react-router";
import { listClass, createClass } from "../../api/class";
import type { classes } from "../../api/class";
import { ArrowUpRight, Plus, X, Loader2, Users, Folder } from "lucide-react";

// Même limite que la colonne class_title en base
const TITLE_MAX = 75;

type LoadStatus = "loading" | "success" | "error";

function studentLabel(count: number) {
    if (count === 0) return "Aucun étudiant";
    return `${count} étudiant${count > 1 ? "s" : ""}`;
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

function ClassMangement() {
    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState<"success" | "error">("success");
    const [title, setTitle] = useState("");
    const [description, setDesciption] = useState("");
    const [datas, setData] = useState<Array<classes>>([]);
    const [status, setStatus] = useState<LoadStatus>("loading");
    const [loadError, setLoadError] = useState("");
    const [refresh, setRefresh] = useState(0);
    const [display, setDisplay] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        document.title = `Corelab | class Management`;
    }, []);

    useEffect(() => {
        let cancelled = false;
        listClass().then((result) => {
            if (cancelled) return;
            if (result.ok) {
                setData(result.datas);
                setStatus("success");
            } else {
                setLoadError(result.message);
                setStatus("error");
            }
        });
        return () => { cancelled = true; };
    }, [refresh]);

    async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        const result = await createClass({ title, description });
        setSubmitting(false);
        setMessage(result.message);
        setMessageType(result.ok ? "success" : "error");
        if (result.ok) {
            setTitle("");
            setDesciption("");
            setDisplay(false);
            setRefresh((r) => r + 1);
        }
    }

    function openForm() {
        setMessage("");
        setDisplay(true);
    }

    function closeForm() {
        setDisplay(false);
        setMessage("");
    }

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
                    <p>{loadError}</p>
                    <button className="btn btn-primary" onClick={() => { setStatus("loading"); setRefresh((r) => r + 1); }}>Réessayer</button>
                </div>
            );
        }

        if (datas.length === 0) {
            return (
                <div className="gridState">
                    <h2>Aucune classe pour le moment</h2>
                    <p>Créez votre première classe pour commencer à inscrire des étudiants.</p>
                    <button className="btn btn-primary" onClick={openForm}><Plus />Créer une classe</button>
                </div>
            );
        }

        return (
            <div className="gridContent">
                {datas.map((data) => (
                    <Link to={`/teacher/classes/${data.class_id}`} className="classCard" key={data.class_id}>
                        <div className="classCard__top">
                            <span className="classCard__avatar" aria-hidden="true"><Folder size={22} /></span>
                            <ArrowUpRight className="classCard__arrow" aria-hidden="true" />
                        </div>
                        <h2 className="classCard__title" title={data.class_title}>{data.class_title}</h2>
                        {data.description
                            ? <p className="classCard__desc" title={data.description}>{data.description}</p>
                            : <p className="classCard__desc classCard__desc--empty">Aucune description</p>}
                        <div className="classCard__footer">
                            <Users size={16} aria-hidden="true" />
                            {studentLabel(data.student_count ?? 0)}
                        </div>
                    </Link>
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
                        <button className="btn btn-primary" onClick={openForm}><Plus />Créer une classe</button>
                    </div>
                    <div className="principalContent">
                        {message && !display && <p role="status" className={`message message--${messageType}`}>{message}</p>}
                        {renderCards()}
                    </div>
                </div>
                <div className={`rightContent ${display ? "display" : ""}`}>
                    <h1>Créer une classe <button type="button" className="btn btn-icon" onClick={closeForm} aria-label="Fermer"><X /></button></h1>
                    <p className="formSubtitle">Vous pourrez ensuite y inscrire des étudiants et y associer des modules.</p>
                    <form className="form" onSubmit={handleSubmit}>
                        {message && display && <p role="alert" className={`message message--${messageType}`}>{message}</p>}

                        <label htmlFor="title">Titre<span className="required">*</span></label>
                        <input
                            type="text"
                            id="title"
                            name="title"
                            required
                            maxLength={TITLE_MAX}
                            autoComplete="off"
                            placeholder="Ex : B3 DEV WEB"
                            value={title}
                            onChange={(e) => setTitle(e.target.value.toUpperCase())}
                        />
                        <div className="fieldFooter">
                            <span>Le titre est écrit en majuscules.</span>
                            <span className={`charCount ${title.length >= TITLE_MAX ? "charCount--limit" : ""}`}>{title.length}/{TITLE_MAX}</span>
                        </div>

                        <label htmlFor="description">Description<span className="required">*</span></label>
                        <textarea
                            name="description"
                            id="description"
                            required
                            placeholder="Ex : Promotion 2026, parcours développement web"
                            value={description}
                            onChange={(e) => setDesciption(e.target.value)}
                        ></textarea>

                        <div className="formActions">
                            <button type="button" className="btn btn-secondary" onClick={closeForm}>Annuler</button>
                            <button type="submit" className="btn btn-primary" disabled={submitting}>
                                {submitting ? <><Loader2 className="spin" />Création...</> : <><Plus />Créer</>}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    )
}

export default ClassMangement;
