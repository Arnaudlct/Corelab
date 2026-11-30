import { authClient } from "../../lib/authClient";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { Link } from "react-router";
import LoginLeftBloc from "../../components/loginLeft";

function ResetPassword() {
    const [newPassword, SetNewPaswword] = useState("");
    const Navigate = useNavigate();
    const [Message, setMessage] = useState("");

    useEffect(() => {
        document.title = `Corelab | Reset password`
    })
    

    async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        const token = new URLSearchParams(window.location.search).get("token");

        if (!token || token === null) {
            return Navigate("/forgot-password")
        }
        const {error} = await authClient.resetPassword({
            newPassword: newPassword,
            token
        })

        if (error) {
            setMessage("Impossible d'enregistrer le nouveau mot de passe.")
        } else {
            setMessage("Mot de passe enregistré avec succès!")
        }
    }

    return (
        <section id= "loginPage">
        <LoginLeftBloc />
        <div className="loginRightBloc">
            <div className="card">
                <h2>Nouveau Mot de passe</h2>
                <form className="form" onSubmit={handleSubmit}>
                    {Message !== "" && <p role="alert" className="message">{Message}</p>}
                    <label htmlFor="password">Mot de passe: </label> <input type="password" id="password" required value={newPassword} onChange={(e) => SetNewPaswword(e.target.value)} />
                    <button type="submit" className="btn btn-primary btn-block">Envoyer le nouveau mot de passe</button>
                </form>
                <Link to="/login">Retour à la page de connexion</Link>
            </div>
        </div>
        </section>
    )
}

export default ResetPassword;