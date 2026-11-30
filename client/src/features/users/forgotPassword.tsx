import { useState, useEffect } from "react";
import { Link } from "react-router";
import { authClient } from "../../lib/authClient";
import LoginLeftBloc from "../../components/loginLeft";

function ForgotPassword () {
    const [email, setEmail] = useState("");
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        document.title = `Corelab | Forgot password`
    })

    async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        const{error} = await authClient.requestPasswordReset({
            email,
            redirectTo: `${window.location.origin}/reset-password`
        })

        if (error) {
            setErrorMessage("Impossible d'envoyer la demande, veuillez réessayer plus tard");
        } else {
            setErrorMessage("Si un compte existe avec cette adresse, un email vient d'être envoyer.")
        }
    }
    return (
        <section id= "loginPage">
        <LoginLeftBloc />
        <div className="loginRightBloc">
            <div className="card">
                <h2>Réinitialisation du mot de passe</h2>
                <form className="form" onSubmit={handleSubmit}>
                    {errorMessage !== "" && <p role="alert" className="message">{errorMessage}</p>}
                    <label htmlFor="email">Email: </label> <input type="email" id="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                    <button type="submit" className="btn btn-primary btn-block">Réinitialiser le mot e passe</button>
                </form>
                <Link to="/login">Retour à la page de connexion</Link>
            </div>
        </div>
        </section>
    )
}

export default ForgotPassword;