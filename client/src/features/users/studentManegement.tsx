import Menu from "../../components/menu";
import { useState, useEffect, useRef, useMemo } from "react";
import { Link } from "react-router";
import { listStudent, studentRegistration } from "../../api/user";
import type { studentType } from "../../api/user";
import { Upload, UserPlus, X, Loader2, Search, Users } from "lucide-react";

function formatDate(date: string) {
    return new Date(date).toLocaleDateString("fr-FR", {day: "numeric", month: "short", year: "numeric"});
}

function StudentManagement() {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [messageInscr, setMessageInscr] = useState("");
    const [messageType, setMessageType] = useState<"success" | "error">("success");
    const [errorField, setErrorField] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [refreshList, setRefreshList] = useState(0);
    const [students, setStudent] = useState<Array<studentType>>([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState("")
    const [display, setDisplay] = useState(false)
    const nameRef = useRef<HTMLInputElement>(null);
    const emailRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        document.title = `Corelab | Student Management`
    }, [])

    useEffect(() => {
        listStudent().then((list) => {
            setStudent(list);
            setLoading(false);
        })
    }, [refreshList])

    // tri naturel ("Student 2" avant "Student 10") puis filtre par la recherche
    const visibleStudents = useMemo(() => {
        const query = search.trim().toLowerCase();
        return [...students]
            .sort((a, b) => a.name.localeCompare(b.name, "fr", {numeric: true, sensitivity: "base"}))
            .filter((student) => !query
                || student.name.toLowerCase().includes(query)
                || student.email.toLowerCase().includes(query));
    }, [students, search])

    function openForm() {
        setDisplay(true);
        // on attend la fin de l'animation du panneau avant de placer le curseur
        setTimeout(() => nameRef.current?.focus(), 300);
    }

    function closeForm() {
        setDisplay(false);
        setMessageInscr("");
        setErrorField("");
    }

    async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        const result = await studentRegistration({name, email});
        setSubmitting(false);

        setMessageInscr(result.message);
        setMessageType(result.ok ? "success" : "error");
        setErrorField(result.field ?? "");

        if (result.ok) {
            // on vide le formulaire pour pouvoir enchaîner un autre étudiant
            setName("");
            setEmail("");
            setRefreshList((r) => r + 1);
            nameRef.current?.focus();
        } else if (result.field === "email") {
            emailRef.current?.focus();
        } else if (result.field === "name") {
            nameRef.current?.focus();
        }
    }

    return (
        <div className="page">
            <Menu />
            <div className="rightBloc">
                <div className="leftContent">
                    <div className="Title">
                        <div className="pageHeading">
                            <h1>Les étudiants</h1>
                            <p>Consultez et ajoutez les comptes étudiants de la plateforme.</p>
                        </div>
                        <div>
                            <Link to="/teacher/students/importation" className="btn btn-secondary"><Upload />Importer un CSV</Link>
                            <button onClick={openForm} className="btn btn-primary"><UserPlus />Ajouter un étudiant</button>
                        </div>
                    </div>
                    <div className="principalContent">
                        <div className="listToolbar">
                            <div className="listToolbar__title">
                                <h2>Étudiants inscrits</h2>
                                <span className="countBadge">{students.length}</span>
                            </div>
                            <label className="searchField">
                                <Search size={18} aria-hidden="true" />
                                <input
                                    type="search"
                                    placeholder="Rechercher par nom ou email"
                                    aria-label="Rechercher un étudiant"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                />
                            </label>
                        </div>

                        {loading ? (
                            <p className="listInfo"><Loader2 className="spin" size={18} />Chargement des étudiants...</p>
                        ) : students.length === 0 ? (
                            <div className="gridState">
                                <Users size={32} aria-hidden="true" />
                                <h2>Aucun étudiant pour le moment</h2>
                                <p>Ajoutez un étudiant ou importez un fichier CSV pour commencer.</p>
                            </div>
                        ) : (
                            <div className="table studentTable">
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Étudiant</th>
                                            <th>Email</th>
                                            <th>Ajouté le</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {visibleStudents.map((student) => (
                                            <tr key={student.id}>
                                                <td className="studentTable__name">{student.name}</td>
                                                <td className="studentTable__email">{student.email}</td>
                                                <td className="studentTable__date">{formatDate(student.createdAt)}</td>
                                            </tr>
                                        ))}
                                        {visibleStudents.length === 0 && (
                                            <tr>
                                                <td colSpan={3} className="studentTable__empty">Aucun étudiant ne correspond à « {search} ».</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                        {!loading && search && visibleStudents.length > 0 && (
                            <p className="listInfo">{visibleStudents.length} résultat{visibleStudents.length > 1 ? "s" : ""} sur {students.length}</p>
                        )}
                    </div>
                </div>
                <div className={`rightContent ${display ? "display" : ""}`}>
                    <h1>Ajouter un étudiant <button type="button" onClick={closeForm} className="btn btn-icon" aria-label="Fermer"><X /></button></h1>
                    <p className="formSubtitle">Le compte étudiant est créé avec un mot de passe généré automatiquement.</p>
                    <form className="form" onSubmit={handleSubmit}>
                        {messageInscr !== "" && <p role="alert" className={`message message--${messageType}`}>{messageInscr}</p>}

                        <label htmlFor="name">Nom et prénom<span className="required">*</span></label>
                        <input
                            ref={nameRef}
                            type="text"
                            id="name"
                            required
                            autoComplete="off"
                            placeholder="Ex : Jean Dupont"
                            className={errorField === "name" ? "is-invalid" : ""}
                            aria-invalid={errorField === "name"}
                            value={name}
                            onChange={(e) => { setName(e.target.value); if (errorField === "name") setErrorField(""); }}
                        />

                        <label htmlFor="email">Email<span className="required">*</span></label>
                        <input
                            ref={emailRef}
                            type="email"
                            id="email"
                            required
                            autoComplete="off"
                            placeholder="Ex : jean.dupont@ecole.fr"
                            className={errorField === "email" ? "is-invalid" : ""}
                            aria-invalid={errorField === "email"}
                            value={email}
                            onChange={(e) => { setEmail(e.target.value); if (errorField === "email") setErrorField(""); }}
                        />

                        <div className="formActions">
                            <button type="button" className="btn btn-secondary" onClick={closeForm}>Annuler</button>
                            <button type="submit" className="btn btn-primary" disabled={submitting}>
                                {submitting ? <><Loader2 className="spin" />Inscription...</> : <><UserPlus />Inscrire</>}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    )
}

export default StudentManagement;
