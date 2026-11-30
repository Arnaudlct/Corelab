import { useState, useEffect } from "react";
import { authClient } from "../../lib/authClient";
import Menu from "../../components/menu";
import { listTeacher } from "../../api/user";
import { UserPlus } from "lucide-react";

type teachers = {
    name : string;
    email : string;
    createdAt : string;
    updatedAt : string
}

function TeacherManagement () {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [teachers, setListTeacher] = useState<Array<teachers>>([]);
    const [refreshList, setRefreshList] = useState(0);
    const [message, setMessage] = useState<string | null>(null);
    const [display, setDisplay] = useState(false)

    useEffect(() => {
        document.title = `Corelab | Teacher Management`
    })

    useEffect(() => {
        listTeacher().then(setListTeacher)
    }, [refreshList])

    async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        setMessage(null);

        const {error} = await authClient.admin.createUser({
            email: email,
            password: crypto.randomUUID(),
            name: name,
            role: "teacher"
        })

        if (error) {
            setMessage("Une erreur s'est produite, veuillez réessayer")
        } else {
            setMessage("Utilisateur enregistré avec succès.")
        }

        setRefreshList(refreshList + 1)
    }

    return (
        <div className="page">
            <Menu />
            <div className="rightBloc">
                <div className="leftContent">
                    <div className="Title">
                        <h1>Gestion des professeurs</h1>
                        <button onClick={() => setDisplay(!display)} className="btn"><UserPlus />Ajouter un prof</button>
                    </div>
                    <div className="principalContent">
                        <h2>Tableau récaputilatif des professeurs ayant un accès</h2>
                        <p>Veuillez consulter la liste de tous les professeurs inscrits sur la plateforme dans le tableau ci-dessous:</p>
                        <div className="table">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Nom & prénom</th>
                                        <th>Email</th>
                                        <th>Date de création</th>
                                        <th>Modifié le</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {
                                        teachers.map((teacher) => (
                                            <tr>
                                                <td key={teacher.name}>{teacher.name}</td>
                                                <td key={teacher.email}>{teacher.email}</td>
                                                <td key={teacher.createdAt}>{new Date(teacher.createdAt).toLocaleDateString("fri-FR", {day: "numeric", month: "short", year: "numeric"})}</td>
                                                <td key={teacher.updatedAt + "updated"}>{new Date(teacher.createdAt).toLocaleDateString("fri-FR", {day: "numeric", month: "short", year: "numeric"})}</td>
                                            </tr>
                                        ))
                                    }
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
                <div className={`rightContent ${display ? "display" : ""} `}>
                    <h1>Ajouter un prof <button onClick={() => setDisplay(false)} className="btn btn-cancel">X</button></h1>
                    <form onSubmit={handleSubmit} className="form">
                        <p role="alert">{message}</p>
                        <label htmlFor="name">Nom et prénom: </label><input type="text" id = "name" value={name} onChange={(event) => setName(event.target.value)}/>
                        <label htmlFor="email">Email: </label><input type="email" id= "email" required value={email} onChange={(e) => setEmail(e.target.value)}/>
                        <button type="submit" className="btn btn-primary btn-block">Inscrire</button>
                    </form>
                </div>
            </div>
        </div>
    )
}

export default TeacherManagement;