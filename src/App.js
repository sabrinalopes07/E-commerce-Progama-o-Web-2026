import React, { useState } from "react";
import "./App.css";
import Home from "./Telas/Home";
import Login from "./Telas/Login";
import Cadastro from "./Telas/Cadastro";
import AdminPainel from "./Telas/Adm";
import Carrinho from "./Telas/Carrinho";

function App() {
  const [paginaAtual, setPaginaAtual] = useState("home");

  if (paginaAtual === "admin") {
    return <AdminPainel onLogout={() => setPaginaAtual("home")} />;
  }

  if (paginaAtual === "login") {
    return (
      <Login
        onSwitchToRegister={() => setPaginaAtual("cadastro")}
        onBackToHome={() => setPaginaAtual("home")}
      />
    );
  }

  if (paginaAtual === "cadastro") {
    return (
      <Cadastro
        onSwitchToLogin={() => setPaginaAtual("login")}
        onBackToHome={() => setPaginaAtual("home")}
      />
    );
  }

  if (paginaAtual === "carrinho") {
    return (
      <Carrinho
        onBackToHome={() => setPaginaAtual("home")}
        onOpenLogin={() => setPaginaAtual("login")}
      />
    );
  }

  return (
    <Home
      onOpenLogin={() => setPaginaAtual("login")}
      onOpenRegister={() => setPaginaAtual("cadastro")}
      onOpenAdmin={() => setPaginaAtual("admin")}
      onOpenCart={() => setPaginaAtual("carrinho")}
    />
  );
}

export default App;