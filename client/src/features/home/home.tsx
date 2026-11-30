import { Navigate } from "react-router";
import Menu from "../../components/menu";
import { authClient } from "../../lib/authClient";
import { useEffect } from "react";
import StudentDashboard from "./studentDashboard";
import TeacherDashboard from "./teacherDashboard";
import AdminDashboard from "./adminDashboard";

const today = new Date().toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric"
});

function Home() {
  const {data, error, isPending} = authClient.useSession();

  useEffect(() => {
    document.title = `Corelab | Dashboard`
  })

  if (isPending) {
    return <p>Chargement...</p>
  }

  if (!data || error) {
    return <Navigate to = "/login" replace />
  } else {
    if (data.user.role === "admin") {
      return AdminHome();
    } else if (data.user.role === "student") {
      return StudentHome();
    } else {
      return TeacherHome();
    }
  }
}

export default Home;

function Title() {
  return(
    <div className="Title">
      <h1>Tableau de bord</h1>
      <p className="date">{today}</p>
    </div>
  )
}

function AdminHome() {

  return (
    <section className="page">
        <Menu />
        <div className="rightBloc" >
          <div className="leftContent">
            <Title />
            <AdminDashboard />
          </div>
        </div>
    </section>
  )
}

function TeacherHome() {

  return (
    <section className="page"> 
      <Menu />
        <div className="rightBloc" >
            <div className="leftContent">
              <Title />
              <TeacherDashboard />
            </div>
        </div>
    </section>
  )
}

function StudentHome() {

  return (
    <section className="page">
      <Menu />
        <div className="rightBloc" >
          <div className="leftContent">
            <Title />
            <StudentDashboard />
          </div>
        </div>
    </section>
  )
}