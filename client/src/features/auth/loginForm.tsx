import { useState, useEffect } from "react";
import { authClient } from "../../lib/authClient";
import { useNavigate } from "react-router";
import { Link } from "react-router";
import LoginLeftBloc from "../../components/loginLeft";

function LoginForm() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const Navigate = useNavigate();
    const { refetch } = authClient.useSession();

    useEffect(() => {
      document.title = `Corelab | Login`
    })

    async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
      event.preventDefault();

      const {error} = await authClient.signIn.email({email, password});
      refetch();
      if (error) {
          if (error) {
            if (error.status === 401) {
                setErrorMessage("Email ou Mot de passe invalide");
            } else if (error.status === 429) {
                setErrorMessage("Trop de tentatives, veuillez réessayer dans quelques minutes.");
            } else {
                setErrorMessage("Un problème est survenu, veuillez réessayer plus tard.");
            }
            return;
        }
      } else {
          Navigate("/");
      }
    }

  return (
    <section id= "loginPage">
      <LoginLeftBloc/>
      <div className="loginRightBloc">
        <div className="card">
            <h2>Page de Connexion</h2>
            <img src="/corelab-mascot.svg" alt="" className="mascot" />
            <form onSubmit={handleSubmit} className="form">
              {errorMessage !== "" && <p role="alert" className="message">{errorMessage}</p>}
              <label htmlFor="email">Email: </label> <input type="email" id="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)}/>
              <label htmlFor="password">Mot de Passe: </label> <input type="password" id="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)}/>
              <button type="submit" className="btn btn-primary btn-block">Se connecter</button>
            </form>
            <Link to="/forgot-password">Mot de passe oublié ?</Link>
        </div>
      </div>
    </section>
  )
}

export default LoginForm;