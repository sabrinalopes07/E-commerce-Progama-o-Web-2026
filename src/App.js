import React, { useEffect, useState } from "react";
import "./App.css";
import Home from "./Telas/Home";
import Login from "./Telas/Login";
import Cadastro from "./Telas/Cadastro";
import AdminPainel from "./Telas/Adm";
import Carrinho from "./Telas/Carrinho";
import MinhasCompras from "./Telas/MinhasCompras";
import EditarUsuarioModal from "./Telas/EditarUsuario";
import { api } from "./services/api";

function App() {
  // Usuário da sessão: { id, nome, perfil } ('CLIENTE' | 'ADMIN') ou null se ninguém estiver logado
  const [usuario, setUsuario] = useState(null);
  const [verificandoSessao, setVerificandoSessao] = useState(true);
  // 'home' | 'login' | 'cadastro' | 'carrinho' | 'compras'
  const [paginaAtual, setPaginaAtual] = useState("home");
  // Para onde ir depois de logar (ex.: quem clicou em "Fazer Login" no carrinho volta ao carrinho)
  const [destinoPosLogin, setDestinoPosLogin] = useState("home");
  const [modalEdicaoAberto, setModalEdicaoAberto] = useState(false);
  const [aviso, setAviso] = useState(""); // mensagem exibida na tela de login

  // Ao abrir/recarregar a página, pergunta ao servidor se ainda existe uma sessão válida
  useEffect(() => {
    api
      .usuarioLogado()
      .then(setUsuario)
      .catch(() => setUsuario(null))
      .finally(() => setVerificandoSessao(false));
  }, []);

  const abrirLogin = (destino = "home") => {
    setDestinoPosLogin(destino);
    setPaginaAtual("login");
  };

  // Volta para a tela de login, deixando ninguém logado
  const voltarParaLogin = (mensagem = "") => {
    setUsuario(null);
    setModalEdicaoAberto(false);
    setDestinoPosLogin("home");
    setPaginaAtual("login");
    setAviso(mensagem);
  };

  const sair = async () => {
    try {
      await api.logout();
    } finally {
      setUsuario(null);
      setModalEdicaoAberto(false);
      setAviso("");
      setPaginaAtual("home");
    }
  };

  if (verificandoSessao) {
    return <div className="flex h-screen items-center justify-center text-gray-500">Carregando...</div>;
  }

  // ----- Administrador logado: interface exclusiva do administrador -----
  if (usuario && usuario.perfil === "ADMIN") {
    return (
      <AdminPainel
        onLogout={sair}
        onSessaoExpirada={() => voltarParaLogin("Sua sessão expirou. Entre novamente.")}
        onContaExcluida={() => voltarParaLogin("Seu cadastro de administrador foi excluído.")}
      />
    );
  }

  // ----- Carrinho: vale para visitante e para cliente (a compra só é efetivada com sessão) -----
  if (paginaAtual === "carrinho") {
    return (
      <Carrinho
        usuarioLogado={usuario}
        onBackToHome={() => setPaginaAtual("home")}
        onOpenLogin={() => abrirLogin("carrinho")}
        onSessaoExpirada={() => voltarParaLogin("Sua sessão expirou. Entre novamente.")}
        onOpenMinhasCompras={() => setPaginaAtual("compras")}
      />
    );
  }

  // ----- Cliente logado -----
  if (usuario) {
    if (paginaAtual === "compras") {
      return (
        <MinhasCompras
          onBackToHome={() => setPaginaAtual("home")}
          onSessaoExpirada={() => voltarParaLogin("Sua sessão expirou. Entre novamente.")}
        />
      );
    }

    return (
      <>
        <Home
          usuario={usuario}
          onOpenCart={() => setPaginaAtual("carrinho")}
          onOpenMinhasCompras={() => setPaginaAtual("compras")}
          onEditarDados={() => setModalEdicaoAberto(true)}
          onSair={sair}
        />
        <EditarUsuarioModal
          isOpen={modalEdicaoAberto}
          onClose={() => setModalEdicaoAberto(false)}
          onSaved={(cliente) => setUsuario((u) => ({ ...u, nome: cliente.nome }))}
          onDeleted={() => voltarParaLogin("Sua conta foi excluída.")}
          onSessaoExpirada={() => voltarParaLogin("Sua sessão expirou. Entre novamente.")}
        />
      </>
    );
  }

  // ----- Visitante (ninguém logado): telas públicas -----
  if (paginaAtual === "login") {
    return (
      <Login
        aviso={aviso}
        onLoginSuccess={(u) => {
          setAviso("");
          setUsuario(u);
          setPaginaAtual(destinoPosLogin);
          setDestinoPosLogin("home");
        }}
        onSwitchToRegister={() => {
          setAviso("");
          setPaginaAtual("cadastro");
        }}
        onBackToHome={() => {
          setAviso("");
          setDestinoPosLogin("home");
          setPaginaAtual("home");
        }}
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

  return (
    <Home
      onOpenLogin={() => abrirLogin("home")}
      onOpenRegister={() => setPaginaAtual("cadastro")}
      onOpenCart={() => setPaginaAtual("carrinho")}
    />
  );
}

export default App;
