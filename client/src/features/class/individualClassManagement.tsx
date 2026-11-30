import Menu from "../../components/menu";
import { useParams } from "react-router";
import { useEffect, useState } from "react";
import type { classes, classModuleDetail } from "../../api/class";
import { getIndividualClass, classStudentInscription, getListStudentClass, deleteStudentFromClass, modifyClass, getListModuleClass, addModuleToClass, deleteModuleFromClass } from "../../api/class";
import { fetchModules } from "../../api/modules";
import type { Module } from "../../api/modules";
import { listStudent } from "../../api/user";
import type { studentType } from "../../api/user";
import { UserX, UserPlus2, Pencil, X, Loader2, BookOpen, BookPlus } from "lucide-react";
import ClassResults from "../class-results/classResults";   // temporaire

// Même limite que la colonne class_title en base
const TITLE_MAX = 75;


function IndividualClass() {
    const {class_id} = useParams();
    const [myClass, setMyClass] = useState<Array<classes>>([]);
    const [title, setTitle] = useState("");
    const [description, setDesciption] = useState("");
    const [students, setStudent] = useState<Array<studentType>>([]);
    const [idStudent, setIDStudent] = useState("");
    const [popup, setPopup] = useState(false);
    const [popupManage, setPopupManage] = useState(false);
    const [message, setMessage] = useState("");
    const [pageMessage, setPageMessage] = useState("");
    const [enrolledStudent, setEnreolledStudent] = useState<Array<studentType>>([]);
    const [refresh, setRefresh] = useState(0);
    const [display, setDisplay] = useState(false)
    const [messageType, setMessageType] = useState<"success" | "error">("success");
    const [pageMessageType, setPageMessageType] = useState<"success" | "error">("success");
    const [loadError, setLoadError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    // Gestion des modules (panneau de droite)
    const [classModules, setClassModules] = useState<Array<classModuleDetail>>([]);
    const [allModules, setAllModules] = useState<Array<Module>>([]);
    const [moduleId, setModuleId] = useState("");
    const [moduleMessage, setModuleMessage] = useState("");
    const [moduleMessageType, setModuleMessageType] = useState<"success" | "error">("success");
    const [moduleSubmitting, setModuleSubmitting] = useState(false);
    const [moduleRefresh, setModuleRefresh] = useState(0);

    useEffect(() => {
        getIndividualClass(class_id).then((result) => {
            if (result.ok) {
                const list = result.datas;
                setMyClass(list);
                setTitle(list[0]?.class_title ?? "");
                setDesciption(list[0]?.description ?? "");
                setLoadError("");
            } else {
                setLoadError(result.message);
            }
        });
    }, [class_id, refresh])

    useEffect(() => {
        document.title = `Corelab | ${myClass[0]?.class_title}`
    }, [myClass])


    useEffect(() => {
        listStudent().then((list) => setStudent(list ?? []));
    }, [])

    useEffect(() => {
        getListStudentClass(class_id).then((result) => {
            if (result.ok) setEnreolledStudent(result.datas);
            else setLoadError(result.message);
        })
    }, [class_id, refresh])

    // Modules attribués à la classe
    useEffect(() => {
        getListModuleClass(class_id).then((result) => {
            if (result.ok) setClassModules(result.datas);
            else {
                setModuleMessage(result.message);
                setModuleMessageType("error");
            }
        })
    }, [class_id, moduleRefresh])

    useEffect(() => {
        if (!popup && !popupManage) return;
        function onKeyDown(e: KeyboardEvent) {
            if (e.key === "Escape") closePopups();
        }
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [popup, popupManage])

    async function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setSubmitting(true);
        const result = await classStudentInscription(idStudent, class_id);
        setSubmitting(false);

        setMessage(result.message);
        setMessageType(result.ok ? "success" : "error");
        if (result.ok) {
            // on vide la sélection pour pouvoir inscrire un autre étudiant
            setIDStudent("");
            setRefresh((r) => r + 1);
        }
    }

    async function onClickDelete(idStudent: string) {
        const result = await deleteStudentFromClass(class_id, idStudent);
        setPageMessage(result.message);
        setPageMessageType(result.ok ? "success" : "error");
        if (result.ok) setRefresh((r) => r + 1);
    }

    async function handleModifySubmit(e: React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        const datas = {title, description};

        setSubmitting(true);
        const result = await modifyClass(class_id, datas);
        setSubmitting(false);

        if (result.ok) {
            // succès : on ferme la fenêtre et on affiche le message sur la page
            closePopups();
            setPageMessage(result.message);
            setPageMessageType("success");
            setRefresh((r) => r + 1);
        } else {
            setMessage(result.message);
            setMessageType("error");
        }
    }

    async function openModules() {
        closePopups();
        setModuleMessage("");
        setModuleId("");
        setDisplay(true);

        // Tous les modules de la plateforme (la liste déroulante ne garde que ceux du prof, voir availableModules)
        const result = await fetchModules();
        if (result.ok) {
            setAllModules(result.datas);
        } else {
            setModuleMessage(result.message);
            setModuleMessageType("error");
        }
    }

    async function handleAddModule(e: React.SubmitEvent<HTMLFormElement>) {
        e.preventDefault();
        setModuleSubmitting(true);
        const result = await addModuleToClass(class_id, moduleId);
        setModuleSubmitting(false);

        setModuleMessage(result.message);
        setModuleMessageType(result.ok ? "success" : "error");
        if (result.ok) {
            // on vide la sélection pour pouvoir attribuer un autre module
            setModuleId("");
            setModuleRefresh((r) => r + 1);
        }
    }

    async function onClickRemoveModule(module_id: number) {
        const result = await deleteModuleFromClass(class_id, module_id);
        setModuleMessage(result.message);
        setModuleMessageType(result.ok ? "success" : "error");
        if (result.ok) setModuleRefresh((r) => r + 1);
    }

    function openEnroll() {
        setDisplay(false);
        setPopupManage(false);
        setMessage("");
        setIDStudent("");
        setPopup(true);
    }

    function openEdit() {
        // on repart des valeurs actuelles de la classe
        setTitle(myClass[0]?.class_title ?? "");
        setDesciption(myClass[0]?.description ?? "");
        setMessage("");
        setDisplay(false);
        setPopup(false);
        setPopupManage(true);
    }

    function closePopups() {
        setPopup(false);
        setPopupManage(false);
        setMessage("");
    }

    // le bouton "Enregistrer" n'est actif que si le titre ou la description a changé
    const hasChanges = title !== (myClass[0]?.class_title ?? "") || description !== (myClass[0]?.description ?? "");

    // la liste ne propose que les modules créés par le prof, et pas ceux déjà attribués à la classe
    const availableModules = allModules.filter((module) => module.isOwner && !classModules.some((assigned) => assigned.module_id === module.id));

    // les étudiants déjà inscrits ne sont pas proposés dans la liste
    const availableStudents = students.filter((student) => !enrolledStudent.some((enrolled) => enrolled.id === student.id));
    
    return (
        <div className="page">
            <Menu />
            <div className="rightBloc">
                <div className="leftContent">
                    <div className="Title">
                        <div className="classTitle">
                            <h1>Gestion de la classe : {myClass[0]?.class_title}</h1>
                            <p><b>Description :</b> {myClass[0]?.description}</p>
                        </div>
                        <button className="btn btn-primary" onClick={openEdit} aria-label="Modifier la classe"><Pencil /></button>
                    </div>
                    <div className="principalContent">
                        {loadError !== "" && <p role="alert" className="message message--error">{loadError}</p>}
                        <div className="manage-btn">
                            <button className="btn btn-primary" onClick={openEnroll}><UserPlus2 />Inscrire un étudiant dans cette classe</button>
                            <button className="btn" onClick={openModules}><BookOpen />Gérer les modules ({classModules.length})</button>
                        </div>
                        <p className="count">Total: {enrolledStudent.length}</p>
                        {pageMessage !== "" && <p role="alert" className={`message message--${pageMessageType}`}>{pageMessage}</p>}
                        <div className="table">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Nom & prénom</th>
                                        <th>Email</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {
                                        enrolledStudent.map((enrolled) => (
                                            <tr key={enrolled.id}>
                                                <td>{enrolled.name}</td>
                                                <td>{enrolled.email}</td>
                                                <td><button className="btn btn-cancel" onClick={() => onClickDelete(enrolled.id)} aria-label={`Désinscrire ${enrolled.name}`} title="Désinscrire"><UserX /></button></td>
                                            </tr>
                                        ))
                                    }
                                </tbody>
                            </table>
                        </div>
                        <ClassResults classId={class_id} modules={classModules} />
                    </div>
                </div>
                 <div className={`rightContent modulesPanel ${display ? "display" : ""}`}>
                    <h1>Gestion des modules <button type="button" className="btn btn-icon" onClick={() => setDisplay(false)} aria-label="Fermer"><X /></button></h1>
                    <p className="formSubtitle">Les étudiants de la classe voient les modules qui lui sont attribués.</p>

                    {moduleMessage !== "" && <p role="alert" className={`message message--${moduleMessageType}`}>{moduleMessage}</p>}

                    <form className="form" onSubmit={handleAddModule}>
                        <label htmlFor="module">Attribuer un module<span className="required">*</span></label>
                        {availableModules.length === 0 ? (
                            <p className="formEmpty">
                                {allModules.length === 0
                                    ? "Aucun module n'existe encore. Créez-en depuis la page « Mes modules »."
                                    : "Tous les modules sont déjà attribués à cette classe."}
                            </p>
                        ) : (
                            <select name="module" id="module" required value={moduleId} onChange={(e) => setModuleId(e.target.value)}>
                                <option value="">Choisir un module...</option>
                                {availableModules.map((module) => (
                                    <option value={module.id} key={module.id}>
                                        {module.title}{module.isOwner ? "" : " (module d'un collègue)"}
                                    </option>
                                ))}
                            </select>
                        )}
                        <button type="submit" className="btn btn-primary" disabled={!moduleId || moduleSubmitting}>
                            {moduleSubmitting ? <><Loader2 className="spin" />Attribution...</> : <><BookPlus />Attribuer</>}
                        </button>
                    </form>

                    <h2 className="modulesPanel__title">Modules attribués ({classModules.length})</h2>
                    {classModules.length === 0 ? (
                        <p className="formEmpty">Aucun module attribué à cette classe.</p>
                    ) : (
                        <ul className="moduleList">
                            {classModules.map((module) => (
                                <li key={module.module_id}>
                                    <BookOpen size={18} aria-hidden="true" />
                                    <span className="moduleList__title" title={module.module_title}>{module.module_title}</span>
                                    <button type="button" className="btn btn-icon" onClick={() => onClickRemoveModule(module.module_id)} aria-label={`Retirer le module ${module.module_title}`} title="Retirer de la classe"><X size={18} /></button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
                {/* Panneau latéral : inscrire un étudiant dans la classe */}
                <div className={`rightContent ${popup ? "display" : ""}`} role="dialog" aria-modal="true" aria-labelledby="enrollTitle">
                    <h1 id="enrollTitle">Ajouter un étudiant <button type="button" className="btn btn-icon" onClick={closePopups} aria-label="Fermer"><X /></button></h1>
                    <p className="formSubtitle">Choisissez l'étudiant à inscrire dans la classe {myClass[0]?.class_title}.</p>
                    <form className="form" onSubmit={handleSubmit}>
                        {popup && message !== "" && <p role="alert" className={`message message--${messageType}`}>{message}</p>}

                        {availableStudents.length === 0 ? (
                            <p className="formEmpty">
                                {students.length === 0
                                    ? "Aucun étudiant n'a encore de compte. Ajoutez-en depuis la page « Les étudiants »."
                                    : "Tous les étudiants sont déjà inscrits dans cette classe."}
                            </p>
                        ) : (
                            <>
                                <label htmlFor="student">Étudiant<span className="required">*</span></label>
                                <select name="student" id="student" required value={idStudent} onChange={(e) => setIDStudent(e.target.value)}>
                                    <option value="">Choisir un étudiant...</option>
                                    {availableStudents.map((student) => (
                                        <option value={student.id} key={student.id}>{student.name} ({student.email})</option>
                                    ))}
                                </select>
                                <div className="fieldFooter">
                                    <span>{availableStudents.length} étudiant{availableStudents.length > 1 ? "s" : ""} disponible{availableStudents.length > 1 ? "s" : ""}</span>
                                </div>
                            </>
                        )}

                        <div className="formActions">
                            <button type="button" className="btn btn-secondary" onClick={closePopups}>Fermer</button>
                            <button type="submit" className="btn btn-primary" disabled={!idStudent || submitting}>
                                {submitting ? <><Loader2 className="spin" />Inscription...</> : <><UserPlus2 />Inscrire</>}
                            </button>
                        </div>
                    </form>
                </div>

                {/* Panneau latéral : modifier le titre et la description de la classe */}
                <div className={`rightContent ${popupManage ? "display" : ""}`} role="dialog" aria-modal="true" aria-labelledby="editTitle">
                    <h1 id="editTitle">Modifier la classe <button type="button" className="btn btn-icon" onClick={closePopups} aria-label="Fermer"><X /></button></h1>
                    <p className="formSubtitle">Modifiez le titre ou la description de la classe {myClass[0]?.class_title}.</p>
                    <form className="form" onSubmit={handleModifySubmit}>
                        {popupManage && message !== "" && <p role="alert" className={`message message--${messageType}`}>{message}</p>}

                        <label htmlFor="title">Titre<span className="required">*</span></label>
                        <input
                            type="text"
                            id="title"
                            name="title"
                            required
                            maxLength={TITLE_MAX}
                            autoComplete="off"
                            value={title}
                            onChange={(e) => setTitle(e.target.value.toUpperCase())}
                        />
                        <div className="fieldFooter">
                            <span>Le titre est écrit en majuscules.</span>
                            <span className={`charCount ${title.length >= TITLE_MAX ? "charCount--limit" : ""}`}>{title.length}/{TITLE_MAX}</span>
                        </div>

                        <label htmlFor="description">Description<span className="required">*</span></label>
                        <textarea name="description" id="description" required value={description} onChange={(e) => setDesciption(e.target.value)}></textarea>
                        <div className="fieldFooter">
                            <span>{hasChanges ? "Modifications non enregistrées" : "Aucune modification"}</span>
                        </div>

                        <div className="formActions">
                            <button type="button" className="btn btn-secondary" onClick={closePopups}>Annuler</button>
                            <button type="submit" className="btn btn-primary" disabled={!hasChanges || submitting}>
                                {submitting ? <><Loader2 className="spin" />Enregistrement...</> : "Enregistrer"}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    )
}

export default IndividualClass;