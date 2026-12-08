import React, { useEffect, useState } from "react";

import {
  Home as HomeIcon,
  User,
  LayoutGrid,
  Package,
  ShoppingBag,
  FileText,
  Settings,
  LogOut,
  Users,
  ShoppingCart,
  Search,
  Pencil,
  Trash2,
  Eye,
  Plus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { api, ApiError } from "../services/api";

// Produtos, categorias e os dados do próprio administrador vêm da API (MySQL).
// A aba "Usuários" (lista de outros usuários) ainda usa o armazenamento local de demonstração:
// ela não faz parte desta entrega e será ligada ao back-end depois.
import {
  listarUsuarios,
  criarUsuario,
  atualizarUsuarioLista,
  removerUsuarioLista,
} from "../services/databaseService";

const formatarMoeda = (valor) =>
  Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const formatarDataHora = (iso) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

// "2026-12-07" -> "07/12/2026" (sem passar por Date, para não deslocar o dia por fuso horário)
const formatarDia = (iso) => iso.split("-").reverse().join("/");

// Data de hoje (ou de N dias atrás) no formato do <input type="date">: AAAA-MM-DD
const dataISO = (diasAtras = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - diasAtras);
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
};

// onLogout: encerra a sessão (botão "Sair").
// onSessaoExpirada: chamado quando a API responde 401/403 (sessão caiu ou perfil sem permissão).
// onContaExcluida: chamado depois que o admin exclui o próprio cadastro.
export default function AdminPainel({ onLogout, onSessaoExpirada, onContaExcluida }) {
  //Menu Lateral tela do Adm
  const [abaAtiva, setAbaAtiva] = useState("dashboard");

  const [tipoRelatorio, setTipoRelatorio] = useState("valor_por_dia"); // "compras_cliente" | "sem_estoque" | "valor_por_dia"
  // Período padrão do relatório "valor recebido por dia": últimos 30 dias
  const [dataInicial, setDataInicial] = useState(() => dataISO(30));
  const [dataFinal, setDataFinal] = useState(() => dataISO(0));

  // Compras de todos os clientes e dados dos relatórios (vêm da API)
  const [compras, setCompras] = useState([]);
  const [relComprasCliente, setRelComprasCliente] = useState([]);
  const [relSemEstoque, setRelSemEstoque] = useState([]);
  const [relValorDia, setRelValorDia] = useState({ dias: [], totalGeral: 0 });
  const [carregandoAba, setCarregandoAba] = useState(false);

  //Funcionalidades
  const [admin, setAdmin] = useState(null);
  const [produtos, setProdutos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [usuarios, setUsuarios] = useState([]);

  // Filtros de busca
  const [buscaUsuario, setBuscaUsuario] = useState("");
  const [buscaCategoria, setBuscaCategoria] = useState("");
  const [buscaProduto, setBuscaProduto] = useState("");

  // Modais
  const [modalProdutoAberto, setModalProdutoAberto] = useState(false);
  const [produtoEditando, setProdutoEditando] = useState(null);
  const [formProduto, setFormProduto] = useState({
    descricao: "",
    preco: "",
    estoque: "",
    categoriaId: "",
  });

  const [modalCategoriaAberto, setModalCategoriaAberto] = useState(false);
  const [categoriaEditando, setCategoriaEditando] = useState(null);
  const [nomeCategoria, setNomeCategoria] = useState("");

  const [modalUsuarioAberto, setModalUsuarioAberto] = useState(false);
  const [usuarioEditando, setUsuarioEditando] = useState(null); // null = novo usuário; objeto = editando usuário ou admin
  const [editandoProprioAdmin, setEditandoProprioAdmin] = useState(false);
  const [formUsuario, setFormUsuario] = useState({
    nome: "",
    email: "",
    telefone: "",
    endereco: "",
    senha: "", // só no formulário do próprio admin; vazio = manter a senha atual
  });

  // Exclusão do próprio cadastro: pede a senha para confirmar
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [senhaExclusao, setSenhaExclusao] = useState("");

  // Mensagens de erro: uma faixa no topo da página e outra dentro de cada janela (modal)
  const [erroPagina, setErroPagina] = useState("");
  const [erroModal, setErroModal] = useState("");
  const [salvando, setSalvando] = useState(false);

  // Trata erros da API: sessão caída volta para o login; o resto vira mensagem na tela.
  // Devolve a mensagem (texto) para quem chamou decidir onde mostrar.
  const mensagemDoErro = (err) => {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403) && onSessaoExpirada) {
      // 403 com senha incorreta (exclusão do cadastro) não é sessão expirada: quem chama trata antes.
      onSessaoExpirada();
      return "";
    }
    if (err instanceof ApiError && err.erros) {
      const detalhes = Object.values(err.erros).filter(Boolean);
      if (detalhes.length) return detalhes.join(" ");
    }
    return err.message || "Erro inesperado. Tente novamente.";
  };

  const carregarTudo = async () => {
    try {
      const [adm, prods, cats, users] = await Promise.all([
        api.meusDadosAdmin(),
        api.listarProdutos(),
        api.listarCategorias(),
        listarUsuarios(),
      ]);
      setAdmin(adm);
      setProdutos(prods);
      setCategorias(cats);
      setUsuarios(users);
    } catch (err) {
      setErroPagina(mensagemDoErro(err));
    }
  };

  useEffect(() => {
    carregarTudo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Carrega os dados da aba "Compras" ou do relatório escolhido sempre que a aba, o tipo ou o período mudam
  useEffect(() => {
    if (abaAtiva !== "compras" && abaAtiva !== "relatorios") return undefined;
    let ativo = true;

    const buscar = async () => {
      if (abaAtiva === "compras") return api.listarCompras().then((r) => ativo && setCompras(r));
      if (tipoRelatorio === "compras_cliente") {
        return api.relatorioComprasPorCliente().then((r) => ativo && setRelComprasCliente(r));
      }
      if (tipoRelatorio === "sem_estoque") {
        return api.relatorioSemEstoque().then((r) => ativo && setRelSemEstoque(r));
      }
      if (!dataInicial || !dataFinal) return undefined; // data apagada no campo: espera preencher
      if (dataInicial > dataFinal) {
        throw new Error("A data inicial não pode ser depois da data final.");
      }
      return api.relatorioValorPorDia(dataInicial, dataFinal).then((r) => ativo && setRelValorDia(r));
    };

    setCarregandoAba(true);
    buscar()
      .then(() => ativo && setErroPagina(""))
      .catch((err) => ativo && setErroPagina(mensagemDoErro(err)))
      .finally(() => ativo && setCarregandoAba(false));

    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abaAtiva, tipoRelatorio, dataInicial, dataFinal]);

  const deletarCompra = async (id) => {
    if (!window.confirm(`Excluir a compra #${id}? Esta ação não pode ser desfeita.`)) return;
    try {
      await api.excluirCompra(id);
      setErroPagina("");
      setCompras((lista) => lista.filter((c) => c.id !== id));
    } catch (err) {
      setErroPagina(mensagemDoErro(err));
    }
  };

  const formatarId = (id) => String(id).padStart(2, "0");

  // --- AÇÕES PRODUTO ---
  const abrirNovoProduto = () => {
    setErroModal("");
    setProdutoEditando(null);
    setFormProduto({
      descricao: "",
      preco: "",
      estoque: "",
      categoriaId: categorias[0]?.id || "",
    });
    setModalProdutoAberto(true);
  };

  const abrirEditarProduto = (prod) => {
    setErroModal("");
    setProdutoEditando(prod);
    setFormProduto({
      descricao: prod.descricao,
      preco: prod.preco,
      estoque: prod.estoque,
      categoriaId: prod.categoriaId,
    });
    setModalProdutoAberto(true);
  };

  const salvarProduto = async (e) => {
    e.preventDefault();
    if (!formProduto.descricao.trim()) return;
    setErroModal("");
    setSalvando(true);
    try {
      if (produtoEditando) {
        await api.atualizarProduto(produtoEditando.id, formProduto);
      } else {
        await api.criarProduto(formProduto);
      }
      setModalProdutoAberto(false);
      setErroPagina("");
      carregarTudo();
    } catch (err) {
      setErroModal(mensagemDoErro(err));
    } finally {
      setSalvando(false);
    }
  };

  const deletarProduto = async (id) => {
    if (!window.confirm("Excluir este produto?")) return;
    try {
      await api.removerProduto(id);
      setErroPagina("");
      carregarTudo();
    } catch (err) {
      setErroPagina(mensagemDoErro(err));
    }
  };

  // --- AÇÕES CATEGORIA ---
  const abrirNovaCategoria = () => {
    setErroModal("");
    setCategoriaEditando(null);
    setNomeCategoria("");
    setModalCategoriaAberto(true);
  };

  const abrirEditarCategoria = (cat) => {
    setErroModal("");
    setCategoriaEditando(cat);
    setNomeCategoria(cat.nome);
    setModalCategoriaAberto(true);
  };

  const salvarCategoria = async (e) => {
    e.preventDefault();
    if (!nomeCategoria.trim()) return;
    setErroModal("");
    setSalvando(true);
    try {
      if (categoriaEditando) {
        await api.atualizarCategoria(categoriaEditando.id, nomeCategoria.trim());
      } else {
        await api.criarCategoria(nomeCategoria.trim());
      }
      setModalCategoriaAberto(false);
      setErroPagina("");
      carregarTudo();
    } catch (err) {
      setErroModal(mensagemDoErro(err));
    } finally {
      setSalvando(false);
    }
  };

  const deletarCategoria = async (id) => {
    if (!window.confirm("Excluir esta categoria?")) return;
    try {
      await api.removerCategoria(id);
      setErroPagina("");
      carregarTudo();
    } catch (err) {
      // ex.: 409 quando ainda existem produtos na categoria
      setErroPagina(mensagemDoErro(err));
    }
  };

  // --- AÇÕES USUÁRIO / ADMIN ---
  const abrirEditarProprioAdmin = () => {
    setErroModal("");
    setConfirmandoExclusao(false);
    setSenhaExclusao("");
    setEditandoProprioAdmin(true);
    setUsuarioEditando(admin);
    setFormUsuario({
      nome: admin?.nome || "",
      email: admin?.email || "",
      telefone: admin?.telefone || "",
      endereco: admin?.endereco || "",
      senha: "",
    });
    setModalUsuarioAberto(true);
  };

  const abrirNovoUsuario = () => {
    setErroModal("");
    setEditandoProprioAdmin(false);
    setUsuarioEditando(null);
    setFormUsuario({ nome: "", email: "", telefone: "", endereco: "", senha: "" });
    setModalUsuarioAberto(true);
  };

  const abrirEditarUsuarioLista = (user) => {
    setErroModal("");
    setEditandoProprioAdmin(false);
    setUsuarioEditando(user);
    setFormUsuario({
      nome: user.nome || "",
      email: user.email || "",
      telefone: user.telefone || "",
      endereco: user.endereco || "",
      senha: "",
    });
    setModalUsuarioAberto(true);
  };

  const salvarUsuario = async (e) => {
    e.preventDefault();
    if (!formUsuario.nome.trim()) return;
    setErroModal("");
    setSalvando(true);
    try {
      if (editandoProprioAdmin) {
        // Dados pessoais do próprio admin -> API. A senha só vai se foi digitada.
        const { senha, ...dados } = formUsuario;
        await api.atualizarMeusDadosAdmin(senha ? { ...dados, senha } : dados);
      } else {
        const { senha, ...dados } = formUsuario; // demo local: lista de outros usuários
        if (usuarioEditando) {
          await atualizarUsuarioLista(usuarioEditando.id, dados);
        } else {
          await criarUsuario(dados);
        }
      }
      setModalUsuarioAberto(false);
      setErroPagina("");
      carregarTudo();
    } catch (err) {
      setErroModal(mensagemDoErro(err));
    } finally {
      setSalvando(false);
    }
  };

  const handleExcluirCadastroAdmin = async (e) => {
    e.preventDefault();
    if (!senhaExclusao) {
      setErroModal("Digite sua senha para confirmar a exclusão.");
      return;
    }
    setErroModal("");
    setSalvando(true);
    try {
      await api.excluirMinhaContaAdmin(senhaExclusao);
      setModalUsuarioAberto(false);
      if (onContaExcluida) onContaExcluida();
    } catch (err) {
      // 403 aqui = senha incorreta (o admin continua logado): mostra a mensagem, não derruba a sessão
      if (err instanceof ApiError && err.status === 403) setErroModal(err.message);
      else setErroModal(mensagemDoErro(err));
    } finally {
      setSalvando(false);
    }
  };

  // Filtros
  const usuariosFiltrados = usuarios.filter(
    (u) =>
      u.nome.toLowerCase().includes(buscaUsuario.toLowerCase()) ||
      u.email.toLowerCase().includes(buscaUsuario.toLowerCase()) ||
      formatarId(u.id).includes(buscaUsuario),
  );

  const categoriasFiltradas = categorias.filter((c) =>
    c.nome.toLowerCase().includes(buscaCategoria.toLowerCase()),
  );

  const produtosFiltrados = produtos.filter((p) =>
    p.descricao.toLowerCase().includes(buscaProduto.toLowerCase()),
  );

  const nomeCategoriaPorId = (id) =>
    categorias.find((c) => Number(c.id) === Number(id))?.nome ||
    "Sem categoria";

  const menuItens = [
    { id: "dashboard", label: "Início / Dashboard", icon: HomeIcon },
    { id: "usuarios", label: "Usuários", icon: User },
    { id: "categorias", label: "Categorias", icon: LayoutGrid },
    { id: "produtos", label: "Produtos", icon: Package },
    { id: "compras", label: "Compras", icon: ShoppingBag },
    { id: "relatorios", label: "Relatórios", icon: FileText },
  ];

  const inputEscuroStyle = {
    backgroundColor: "#DEECFF",
    color: "#475569",
    borderRadius: "8px",
    padding: "12px 14px",
    width: "100%",
    fontSize: "14px",
    border: "none",
    outline: "none",
  };

  return (
    <div className="flex min-h-screen w-full bg-[#eef2f7] [font-family:Roboto,sans-serif]">
      {/* SIDEBAR ESQUERDA */}
      <aside className="w-[280px] shrink-0 bg-white  flex flex-col justify-between">
        <div>
          {/* Perfil do Admin */}
          <div className="p-6 border-b border-gray-200 flex items-start justify-between gap-2">
            <div className="flex items-center gap-4 min-w-0">
              <div className="h-10 w-10 rounded-full bg-[#E2E8F0] border border-slate-400 shrink-0 flex items-center justify-center text-[#0F172A] font-bold">
                {(admin?.nome || "A").charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-[16px] font-bold text-[#0F172A]">
                  {admin?.nome || "Admin User"}
                </p>
                <p className="text-[14px] text-[#475569] underline ">
                  {admin?.email || "email.usuario@gmail.com"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={abrirEditarProprioAdmin}
              title="Alterar dados pessoais"
              className="text-[#1F1F1F] hover:text-blue-600 transition cursor-pointer shrink-0 "
            >
              <Settings className="h-6 w-6" />
            </button>
          </div>

          {/* Menu lateral */}
          <nav className="p-3 space-y-1.5">
            {menuItens.map((item) => {
              const Icone = item.icon;
              const ativo = abaAtiva === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAbaAtiva(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-3 rounded-lg text-[16px]  transition cursor-pointer ${
                    ativo
                      ? "bg-[#0052FF] text-white shadow-sm font-medium"
                      : "text-[#0F172A] hover:bg-slate-100"
                  }`}
                >
                  <Icone className="h-5 w-5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sair / Logout */}
        <div className="p-6 border-t border-gray-300">
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-2 text-sm font-bold text-[#0F172A] hover:text-red-600 transition cursor-pointer"
          >
            <span>Sair / Logout</span>
            <LogOut className="h-5 w-5 text-red-500" />
          </button>
        </div>
      </aside>

      {/* CONTEÚDO PRINCIPAL */}
      <main className="flex-1 min-w-0 pl-[34px] pr-[38px] py-6 overflow-y-auto text-left">
        {erroPagina && (
          <p
            role="alert"
            className="mb-4 flex items-start justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            <span>{erroPagina}</span>
            <button
              type="button"
              onClick={() => setErroPagina("")}
              className="font-bold cursor-pointer"
              aria-label="Fechar aviso"
            >
              ×
            </button>
          </p>
        )}

        {/* ABA 1: INÍCIO / DASHBOARD */}
        {abaAtiva === "dashboard" && (
          <div className="w-full">
            <h1 className="text-[32px] font-extrabold text-[#0F172A] mb-12 mt-[52px]">
              Painel Administrativo
            </h1>

            {/* 4 Cards Superiores */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
              <div className="bg-white rounded-xl border border-slate-300 p-4 flex flex-col items-center w-[365px] h-[300px] ">
                <User className="h-9 w-9 text-[#0F172A] mb-3" />
                <div className="w-full h-[220px] rounded-lg bg-[#E2E8F0] flex flex-col items-center justify-center">
                  <span className="text-[64px] font-extrabold text-[#0052FF]">
                    {usuarios.length}
                  </span>
                  <span className="text-[24px] font-medium text-black-600 mt-1">
                    Usuários
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-300 p-4 flex flex-col items-center w-[365px] h-[300px]">
                <ShoppingCart className="h-9 w-9 text-[#0F172A] mb-3" />
                <div className="w-full h-[220px] rounded-lg bg-[#E2E8F0] flex flex-col items-center justify-center">
                  <span className="text-[64px] font-extrabold text-[#0052FF]">
                    {produtos.length}
                  </span>
                  <span className="text-[22px] font-medium text-black-600 mt-1">
                    Produtos
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-300 p-4 flex flex-col items-center w-[365px] h-[300px]">
                <ShoppingBag className="h-9 w-9 text-[#0F172A] mb-3" />
                <div className="w-full h-[220px] rounded-lg bg-[#E2E8F0] flex flex-col items-center justify-center">
                  <span className="text-[64px] font-extrabold text-[#0052FF]">
                    {categorias.length}
                  </span>
                  <span className="text-[22px] font-medium text-black-600 mt-1">
                    Categorias
                  </span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-300 p-4 flex flex-col items-center w-[365px] h-[300px]">
                <Package className="h-9 w-9 text-[#0F172A] mb-3" />
                <div className="w-full h-[220px] rounded-lg bg-[#E2E8F0] flex flex-col items-center justify-center">
                  <span className="text-[64px] font-extrabold text-[#0052FF]">
                    {produtos.reduce(
                      (acc, p) => acc + Number(p.estoque || 0),
                      0,
                    )}
                  </span>
                  <span className="text-[22px] font-medium text-black-600 mt-1">
                    Itens em Estoque
                  </span>
                </div>
              </div>
            </div>

            {/* Acesso Rápido */}
            <h2 className="text-[28px] font-extrabold text-[#0F172A] mb-4">
              Acesso rápido
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <button
                type="button"
                onClick={() => setAbaAtiva("usuarios")}
                className="bg-white rounded-xl p-6 flex items-center gap-3 text-left font-bold text-lg text-[#0F172A] hover:shadow-md transition cursor-pointer"
              >
                <Users className="h-6 w-6" />
                <span>Gerenciar usuários</span>
              </button>

              <button
                type="button"
                onClick={() => setAbaAtiva("categorias")}
                className="bg-white rounded-xl p-6 flex items-center gap-3 text-left font-bold text-lg text-[#0F172A] hover:shadow-md transition cursor-pointer"
              >
                <LayoutGrid className="h-6 w-6" />
                <span>Gerenciar categorias</span>
              </button>

              <button
                type="button"
                onClick={() => setAbaAtiva("produtos")}
                className="bg-white rounded-xl p-6 flex items-center gap-3 text-left font-bold text-lg text-[#0F172A] hover:shadow-md transition cursor-pointer"
              >
                <Package className="h-6 w-6" />
                <span>Gerenciar produtos</span>
              </button>

              <button
                type="button"
                onClick={() => setAbaAtiva("relatorios")}
                className="bg-white rounded-xl p-6 flex items-center gap-3 text-left font-bold text-lg text-[#0F172A] hover:shadow-md transition cursor-pointer"
              >
                <FileText className="h-6 w-6" />
                <span>Visualizar relatórios</span>
              </button>
            </div>
          </div>
        )}

        {/* ABA 2: USUÁRIOS */}
        {abaAtiva === "usuarios" && (
          <div className="flex-1 min-w-0 pl-[34px] pr-[38px] py-6 overflow-y-auto text-left">
            <div className="flex items-center justify-between mb-6">
              <h1 className="text-3xl font-extrabold text-[#0F172A]">
                Usuários
              </h1>
              <button
                type="button"
                onClick={abrirNovoUsuario}
                className="flex items-center gap-2 rounded-lg bg-[#0055FF] px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 transition cursor-pointer"
              >
                <Plus className="h-5 w-5" />
                <span>Novo Usuário</span>
              </button>
            </div>

            <div className="bg-white rounded-xl px-4 py-3 mb-5 flex items-center gap-2">
              <input
                type="text"
                placeholder="Buscar por nome, email ou ID"
                value={buscaUsuario}
                onChange={(e) => setBuscaUsuario(e.target.value)}
                style={{
                  backgroundColor: "transparent",
                  border: "none",
                  padding: 0,
                  boxShadow: "none",
                }}
                className="w-full text-sm text-slate-700 focus:outline-none"
              />
            </div>

            <div className="bg-white rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-sm text-slate-600">
                    <th className="py-4 px-6 font-medium">ID</th>
                    <th className="py-4 px-6 font-medium">Nome</th>
                    <th className="py-4 px-6 font-medium">E-mail</th>
                    <th className="py-4 px-6 font-medium text-right pr-12">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {usuariosFiltrados.map((u) => (
                    <tr
                      key={u.id}
                      className="border-b border-slate-300 last:border-none text-sm text-slate-700"
                    >
                      <td className="py-4 px-6">{formatarId(u.id)}</td>
                      <td className="py-4 px-6">{u.nome}</td>
                      <td className="py-4 px-6">{u.email}</td>
                      <td className="py-4 px-6 text-right pr-10">
                        <div className="inline-flex items-center gap-4">
                          <button
                            type="button"
                            onClick={() => abrirEditarUsuarioLista(u)}
                            className="text-slate-800 hover:text-blue-600 cursor-pointer"
                            title="Editar"
                          >
                            <Pencil className="h-5 w-5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await removerUsuarioLista(u.id);
                              carregarTudo();
                            }}
                            className="text-red-600 hover:text-red-800 cursor-pointer"
                            title="Remover"
                          >
                            <Trash2 className="h-5 w-5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <PaginacaoVisual />
          </div>
        )}

        {/* ABA 3: CATEGORIAS */}
        {abaAtiva === "categorias" && (
          <div className="flex-1 min-w-0 pl-[34px] pr-[38px] py-6 overflow-y-auto text-left">
            <div className="flex items-center justify-between mb-6">
              <h1 className="text-3xl font-extrabold text-[#0F172A]">
                Categorias
              </h1>
              <button
                type="button"
                onClick={abrirNovaCategoria}
                className="flex items-center gap-2 rounded-lg bg-[#0055FF] px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 transition cursor-pointer"
              >
                <Plus className="h-5 w-5" />
                <span>Nova categoria</span>
              </button>
            </div>

            <div className="bg-white rounded-xl px-4 py-3 mb-5 flex items-center justify-between gap-2">
              <input
                type="text"
                placeholder="Buscar categoria..."
                value={buscaCategoria}
                onChange={(e) => setBuscaCategoria(e.target.value)}
                style={{
                  backgroundColor: "transparent",
                  border: "none",
                  padding: 0,
                  boxShadow: "none",
                }}
                className="w-full text-sm text-slate-700 focus:outline-none"
              />
              <Search className="h-5 w-5 text-slate-800 shrink-0" />
            </div>

            <div className="bg-white rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-sm text-slate-600">
                    <th className="py-4 px-6 font-medium">ID</th>
                    <th className="py-4 px-6 font-medium">Nome</th>
                    <th className="py-4 px-6 font-medium text-right pr-14">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {categoriasFiltradas.map((cat) => (
                    <tr
                      key={cat.id}
                      className="border-b border-slate-300 last:border-none text-sm text-slate-700"
                    >
                      <td className="py-4 px-6">{formatarId(cat.id)}</td>
                      <td className="py-4 px-6">{cat.nome}</td>
                      <td className="py-4 px-6 text-right pr-10">
                        <div className="inline-flex items-center gap-4">
                          <button
                            type="button"
                            onClick={() => abrirEditarCategoria(cat)}
                            className="text-slate-800 hover:text-blue-600 cursor-pointer"
                            title="Visualizar"
                          >
                            <Eye className="h-5 w-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => abrirEditarCategoria(cat)}
                            className="text-slate-800 hover:text-blue-600 cursor-pointer"
                            title="Editar"
                          >
                            <Pencil className="h-5 w-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deletarCategoria(cat.id)}
                            className="text-red-600 hover:text-red-800 cursor-pointer"
                            title="Excluir"
                          >
                            <Trash2 className="h-5 w-5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <PaginacaoVisual />
          </div>
        )}

        {/* ABA 4: PRODUTOS (CRUD Completo conforme TF03) */}
        {abaAtiva === "produtos" && (
          <div className="flex-1 min-w-0 pl-[34px] pr-[38px] py-6 overflow-y-auto text-left">
            <div className="flex items-center justify-between mb-6">
              <h1 className="text-3xl font-extrabold text-[#0F172A]">
                Produtos
              </h1>
              <button
                type="button"
                onClick={abrirNovoProduto}
                className="flex items-center gap-2 rounded-lg bg-[#0055FF] px-5 py-3 text-sm font-bold text-white hover:bg-blue-700 transition cursor-pointer"
              >
                <Plus className="h-5 w-5" />
                <span>Novo Produto</span>
              </button>
            </div>

            <div className="bg-white rounded-xl px-4 py-3 mb-5 flex items-center justify-between gap-2">
              <input
                type="text"
                placeholder="Buscar produto por descrição..."
                value={buscaProduto}
                onChange={(e) => setBuscaProduto(e.target.value)}
                style={{
                  backgroundColor: "transparent",
                  border: "none",
                  padding: 0,
                  boxShadow: "none",
                }}
                className="w-full text-sm text-slate-700 focus:outline-none"
              />
              <Search className="h-5 w-5 text-slate-800 shrink-0" />
            </div>

            <div className="bg-white rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-sm text-slate-600">
                    <th className="py-4 px-6 font-medium">ID</th>
                    <th className="py-4 px-6 font-medium">Descrição</th>
                    <th className="py-4 px-6 font-medium">Categoria</th>
                    <th className="py-4 px-6 font-medium">Preço</th>
                    <th className="py-4 px-6 font-medium">Estoque</th>
                    <th className="py-4 px-6 font-medium text-right pr-12">
                      Ações
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {produtosFiltrados.map((prod) => (
                    <tr
                      key={prod.id}
                      className="border-b border-slate-300 last:border-none text-sm text-slate-700"
                    >
                      <td className="py-4 px-6">{formatarId(prod.id)}</td>
                      <td className="py-4 px-6 font-medium text-[#0F172A]">
                        {prod.descricao}
                      </td>
                      <td className="py-4 px-6">
                        {nomeCategoriaPorId(prod.categoriaId)}
                      </td>
                      <td className="py-4 px-6">
                        R$ {Number(prod.preco).toFixed(2).replace(".", ",")}
                      </td>
                      <td className="py-4 px-6">{prod.estoque} un.</td>
                      <td className="py-4 px-6 text-right pr-10">
                        <div className="inline-flex items-center gap-4">
                          <button
                            type="button"
                            onClick={() => abrirEditarProduto(prod)}
                            className="text-slate-800 hover:text-blue-600 cursor-pointer"
                            title="Editar produto"
                          >
                            <Pencil className="h-5 w-5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deletarProduto(prod.id)}
                            className="text-red-600 hover:text-red-800 cursor-pointer"
                            title="Excluir produto"
                          >
                            <Trash2 className="h-5 w-5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <PaginacaoVisual />
          </div>
        )}

        {/* ABA: COMPRAS (visualização e exclusão de compras de qualquer cliente) */}
        {abaAtiva === "compras" && (
          <div className="w-full">
            <h1 className="text-[32px] font-extrabold text-[#0F172A] mb-6">
              Compras
            </h1>

            <div className="w-full rounded-2xl bg-white p-7 shadow-sm">
              <p className="text-sm text-slate-700 mb-6">
                Compras efetivadas por todos os clientes. Excluir uma compra não
                devolve os itens ao estoque.
              </p>

              {carregandoAba && compras.length === 0 && (
                <p className="text-sm text-slate-500">Carregando compras...</p>
              )}

              {!carregandoAba && compras.length === 0 && (
                <p className="text-sm text-slate-500">Nenhuma compra registrada.</p>
              )}

              <div className="space-y-5">
                {compras.map((c) => (
                  <article key={c.id} className="rounded-xl border border-slate-200 p-5">
                    <header className="flex flex-wrap items-start justify-between gap-4 pb-3 border-b border-slate-200">
                      <div>
                        <h2 className="text-base font-extrabold text-[#0F172A]">
                          Compra #{c.id}
                        </h2>
                        <p className="text-sm text-slate-600">
                          {c.cliente?.nome} ({c.cliente?.email})
                        </p>
                        <p className="text-xs text-slate-500">{formatarDataHora(c.dataHora)}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <p className="text-xl font-extrabold text-[#0052FF]">
                          {formatarMoeda(c.total)}
                        </p>
                        <button
                          type="button"
                          onClick={() => deletarCompra(c.id)}
                          title="Excluir compra"
                          className="rounded-lg border border-red-300 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 transition cursor-pointer"
                        >
                          Excluir
                        </button>
                      </div>
                    </header>

                    <table className="w-full text-left text-sm mt-3">
                      <thead>
                        <tr className="text-slate-500">
                          <th className="py-1.5 font-medium">Produto</th>
                          <th className="py-1.5 font-medium text-right">Qtd.</th>
                          <th className="py-1.5 font-medium text-right">Preço unit.</th>
                          <th className="py-1.5 font-medium text-right">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {c.itens.map((i) => (
                          <tr key={i.idProduto}>
                            <td className="py-2">{i.descricao}</td>
                            <td className="py-2 text-right">{i.quantidade}</td>
                            <td className="py-2 text-right">{formatarMoeda(i.preco)}</td>
                            <td className="py-2 text-right font-bold">{formatarMoeda(i.subtotal)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </article>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ABA: RELATÓRIOS GERENCIAIS */}
        {abaAtiva === "relatorios" && (
          <div className="w-full">
            <h1 className="text-[32px] font-extrabold text-[#0F172A] mb-6">
              Relatórios
            </h1>

            {/* Seletor de tipos de relatório */}
            <div className="flex flex-wrap items-center gap-4 mb-6">
              <button
                type="button"
                onClick={() => setTipoRelatorio("compras_cliente")}
                className={`rounded-xl px-6 py-4 text-sm font-medium transition cursor-pointer ${
                  tipoRelatorio === "compras_cliente"
                    ? "bg-[#0052FF] text-white font-semibold"
                    : "bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                Compras por cliente
              </button>

              <button
                type="button"
                onClick={() => setTipoRelatorio("sem_estoque")}
                className={`rounded-xl px-6 py-4 text-sm font-medium transition cursor-pointer ${
                  tipoRelatorio === "sem_estoque"
                    ? "bg-[#0052FF] text-white font-semibold"
                    : "bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                Produtos sem estoque
              </button>

              <button
                type="button"
                onClick={() => setTipoRelatorio("valor_por_dia")}
                className={`rounded-xl px-6 py-4 text-sm font-medium transition cursor-pointer ${
                  tipoRelatorio === "valor_por_dia"
                    ? "bg-[#0052FF] text-white font-semibold"
                    : "bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                Valor recebido por dia
              </button>
            </div>

            {/* Cartão branco principal */}
            <div className="w-full rounded-2xl bg-white p-7 shadow-sm">
              {tipoRelatorio === "valor_por_dia" && (
                <>
                  <h2 className="text-2xl font-extrabold text-[#0F172A] mb-2">
                    Valor recebido por dia
                  </h2>
                  <p className="text-sm text-slate-700 mb-6">
                    Total de valor recebido por dia em um determinado periodo.
                  </p>

                  <div className="flex flex-wrap items-end gap-5 mb-6">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Data inicial
                      </label>
                      <input
                        type="date"
                        value={dataInicial}
                        onChange={(e) => setDataInicial(e.target.value)}
                        className="rounded-lg bg-[#E2E8F0] px-4 py-2.5 text-sm text-[#0F172A] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Data final
                      </label>
                      <input
                        type="date"
                        value={dataFinal}
                        onChange={(e) => setDataFinal(e.target.value)}
                        className="rounded-lg bg-[#E2E8F0] px-4 py-2.5 text-sm text-[#0F172A] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="w-full overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#E2E8F0] text-sm text-slate-700">
                          <th className="py-3 px-4 font-medium rounded-tl-lg w-1/2">
                            Data
                          </th>
                          <th className="py-3 px-4 font-medium rounded-tr-lg w-1/2">
                            Valor total recebido
                          </th>
                        </tr>
                      </thead>
                      <tbody className="text-sm text-slate-700 divide-y divide-slate-300">
                        {relValorDia.dias.length === 0 ? (
                          <tr>
                            <td colSpan={2} className="py-4 px-4 text-slate-500">
                              {carregandoAba
                                ? "Carregando..."
                                : "Nenhuma compra no período selecionado."}
                            </td>
                          </tr>
                        ) : (
                          relValorDia.dias.map((d) => (
                            <tr key={d.dia}>
                              <td className="py-3 px-4">{formatarDia(d.dia)}</td>
                              <td className="py-3 px-4">{formatarMoeda(d.total)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      {relValorDia.dias.length > 0 && (
                        <tfoot>
                          <tr className="bg-[#F1F5F9] text-sm font-extrabold text-[#0F172A]">
                            <td className="py-3 px-4">Total do período</td>
                            <td className="py-3 px-4">{formatarMoeda(relValorDia.totalGeral)}</td>
                          </tr>
                        </tfoot>
                      )}
                    </table>
                  </div>
                </>
              )}

              {tipoRelatorio === "sem_estoque" && (
                <>
                  <h2 className="text-2xl font-extrabold text-[#0F172A] mb-2">
                    Produtos sem estoque
                  </h2>
                  <p className="text-sm text-slate-700 mb-6">
                    Listagem de produtos com quantidade em estoque igual a zero.
                  </p>

                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#E2E8F0] text-sm text-slate-700">
                        <th className="py-3 px-4 font-medium">ID</th>
                        <th className="py-3 px-4 font-medium">Descrição</th>
                        <th className="py-3 px-4 font-medium">Estoque</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm text-slate-700 divide-y divide-slate-300">
                      {relSemEstoque.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-4 px-4 text-slate-500">
                            {carregandoAba
                              ? "Carregando..."
                              : "Nenhum produto sem estoque no momento."}
                          </td>
                        </tr>
                      ) : (
                        relSemEstoque.map((p) => (
                          <tr key={p.id}>
                            <td className="py-3 px-4">{formatarId(p.id)}</td>
                            <td className="py-3 px-4">{p.descricao}</td>
                            <td className="py-3 px-4">{p.quantidade}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </>
              )}

              {tipoRelatorio === "compras_cliente" && (
                <>
                  <h2 className="text-2xl font-extrabold text-[#0F172A] mb-2">
                    Compras por cliente
                  </h2>
                  <p className="text-sm text-slate-700 mb-6">
                    Resumo de compras registradas por cliente.
                  </p>

                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#E2E8F0] text-sm text-slate-700">
                        <th className="py-3 px-4 font-medium">Cliente</th>
                        <th className="py-3 px-4 font-medium">E-mail</th>
                        <th className="py-3 px-4 font-medium">Nº de compras</th>
                        <th className="py-3 px-4 font-medium">
                          Total comprado
                        </th>
                      </tr>
                    </thead>
                    <tbody className="text-sm text-slate-700 divide-y divide-slate-300">
                      {relComprasCliente.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-4 px-4 text-slate-500">
                            {carregandoAba ? "Carregando..." : "Nenhum cliente cadastrado."}
                          </td>
                        </tr>
                      ) : (
                        relComprasCliente.map((c) => (
                          <tr key={c.id}>
                            <td className="py-3 px-4">{c.nome}</td>
                            <td className="py-3 px-4">{c.email}</td>
                            <td className="py-3 px-4">{c.quantidadeCompras}</td>
                            <td className="py-3 px-4">{formatarMoeda(c.total)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </>
              )}
            </div>
          </div>
        )}
      </main>

      {/* MODAL: NOVO / EDITAR PRODUTO (Idêntico ao wireframe) */}
      {modalProdutoAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={salvarProduto}
            className="w-full max-w-[680px] rounded-2xl bg-white p-8 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setModalProdutoAberto(false)}
              className="text-2xl font-bold text-[#0F172A] hover:text-blue-600 mb-4 cursor-pointer"
            >
              &lt;
            </button>

            <h2 className="text-3xl font-extrabold text-[#0F172A] mb-6">
              {produtoEditando ? "Editar Produto" : "Novo Produto"}
            </h2>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-600 mb-1.5">
                  Descrição
                </label>
                <input
                  type="text"
                  required
                  value={formProduto.descricao}
                  onChange={(e) =>
                    setFormProduto({
                      ...formProduto,
                      descricao: e.target.value,
                    })
                  }
                  style={inputEscuroStyle}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-600 mb-1.5">
                    Preço
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formProduto.preco}
                    onChange={(e) =>
                      setFormProduto({ ...formProduto, preco: e.target.value })
                    }
                    style={inputEscuroStyle}
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-600 mb-1.5">
                    Estoque
                  </label>
                  <input
                    type="number"
                    required
                    value={formProduto.estoque}
                    onChange={(e) =>
                      setFormProduto({
                        ...formProduto,
                        estoque: e.target.value,
                      })
                    }
                    style={inputEscuroStyle}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-600 mb-1.5">
                  Categoria
                </label>
                <select
                  value={formProduto.categoriaId}
                  onChange={(e) =>
                    setFormProduto({
                      ...formProduto,
                      categoriaId: e.target.value,
                    })
                  }
                  style={inputEscuroStyle}
                >
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {erroModal && (
              <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
                {erroModal}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 mt-8">
              <button
                type="button"
                onClick={() => setModalProdutoAberto(false)}
                className="rounded-lg bg-[#C9C9C9] px-7 py-3 text-sm font-bold text-white hover:bg-gray-400 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className="rounded-lg bg-[#0055FF] px-8 py-3 text-sm font-bold text-white hover:bg-blue-700 transition cursor-pointer disabled:opacity-60"
              >
                Salvar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: NOVA / EDITAR CATEGORIA */}
      {modalCategoriaAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={salvarCategoria}
            className="w-full max-w-[520px] rounded-2xl bg-white p-8 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setModalCategoriaAberto(false)}
              className="text-2xl font-bold text-[#0F172A] hover:text-blue-600 mb-4 cursor-pointer"
            >
              &lt;
            </button>

            <h2 className="text-3xl font-extrabold text-[#0F172A] mb-6">
              {categoriaEditando ? "Editar Categoria" : "Nova Categoria"}
            </h2>

            <div>
              <label className="block text-sm font-bold text-slate-600 mb-1.5">
                Nome da Categoria
              </label>
              <input
                type="text"
                required
                value={nomeCategoria}
                onChange={(e) => setNomeCategoria(e.target.value)}
                style={inputEscuroStyle}
              />
            </div>

            {erroModal && (
              <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
                {erroModal}
              </p>
            )}

            <div className="flex items-center justify-end gap-3 mt-8">
              <button
                type="button"
                onClick={() => setModalCategoriaAberto(false)}
                className="rounded-lg bg-[#C9C9C9] px-7 py-3 text-sm font-bold text-white hover:bg-gray-400 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className="rounded-lg bg-[#0055FF] px-8 py-3 text-sm font-bold text-white hover:bg-blue-700 transition cursor-pointer disabled:opacity-60"
              >
                Salvar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: EDITAR DADOS DO USUÁRIO / NOVO USUÁRIO (Idêntico ao wireframe) */}
      {modalUsuarioAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={salvarUsuario}
            className="w-full max-w-[680px] rounded-2xl bg-white p-8 shadow-2xl"
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <button
                  type="button"
                  onClick={() => setModalUsuarioAberto(false)}
                  className="text-2xl font-bold text-[#0F172A] hover:text-blue-600 mb-4 block cursor-pointer"
                >
                  &lt;
                </button>
                <h2 className="text-3xl font-extrabold text-[#0F172A]">
                  {usuarioEditando ? "Editar dados do usuário" : "Novo Usuário"}
                </h2>
              </div>

              <div className="flex flex-col items-center gap-2">
                <div className="h-20 w-20 rounded-full bg-[#DCE3EC] border-2 border-slate-400" />
                <button
                  type="button"
                  className="rounded-lg bg-[#C9C9C9] px-4 py-2 text-xs font-bold text-white hover:bg-gray-400 transition cursor-pointer"
                >
                  Alterar foto
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-600 mb-1.5">
                  Nome Completo
                </label>
                <input
                  type="text"
                  required
                  value={formUsuario.nome}
                  onChange={(e) =>
                    setFormUsuario({ ...formUsuario, nome: e.target.value })
                  }
                  style={inputEscuroStyle}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-600 mb-1.5">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={formUsuario.email}
                    onChange={(e) =>
                      setFormUsuario({ ...formUsuario, email: e.target.value })
                    }
                    style={inputEscuroStyle}
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-600 mb-1.5">
                    Telefone
                  </label>
                  <input
                    type="text"
                    value={formUsuario.telefone}
                    onChange={(e) =>
                      setFormUsuario({
                        ...formUsuario,
                        telefone: e.target.value,
                      })
                    }
                    style={inputEscuroStyle}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-600 mb-1.5">
                  Endereço
                </label>
                <input
                  type="text"
                  value={formUsuario.endereco}
                  onChange={(e) =>
                    setFormUsuario({ ...formUsuario, endereco: e.target.value })
                  }
                  style={inputEscuroStyle}
                />
              </div>

              {/* Só no formulário do próprio admin: troca de senha (opcional) */}
              {editandoProprioAdmin && (
                <div>
                  <label className="block text-sm font-bold text-slate-600 mb-1.5">
                    Nova senha (deixe em branco para manter a atual)
                  </label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={formUsuario.senha}
                    onChange={(e) =>
                      setFormUsuario({ ...formUsuario, senha: e.target.value })
                    }
                    style={inputEscuroStyle}
                  />
                </div>
              )}

              {/* Confirmação da exclusão do próprio cadastro: pede a senha */}
              {editandoProprioAdmin && confirmandoExclusao && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                  <p className="text-sm font-bold text-red-700 mb-2">
                    Esta ação é permanente. Digite sua senha para excluir o seu cadastro.
                  </p>
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={senhaExclusao}
                    onChange={(e) => setSenhaExclusao(e.target.value)}
                    onKeyDown={(e) => {
                      // Enter aqui confirma a exclusão (e não envia o formulário de "Salvar")
                      if (e.key === "Enter") handleExcluirCadastroAdmin(e);
                    }}
                    placeholder="Sua senha"
                    style={inputEscuroStyle}
                  />
                  <div className="flex justify-end gap-3 mt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmandoExclusao(false);
                        setSenhaExclusao("");
                        setErroModal("");
                      }}
                      className="rounded-lg bg-[#C9C9C9] px-4 py-2 text-xs font-bold text-white hover:bg-gray-400 transition cursor-pointer"
                    >
                      Voltar
                    </button>
                    <button
                      type="button"
                      onClick={handleExcluirCadastroAdmin}
                      disabled={salvando}
                      className="rounded-lg bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-700 transition cursor-pointer disabled:opacity-60"
                    >
                      Confirmar exclusão
                    </button>
                  </div>
                </div>
              )}
            </div>

            {erroModal && (
              <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
                {erroModal}
              </p>
            )}

            <div className="flex items-center justify-between gap-3 mt-8">
              {editandoProprioAdmin ? (
                <button
                  type="button"
                  onClick={() => {
                    setErroModal("");
                    setConfirmandoExclusao(true);
                  }}
                  className="rounded-lg border border-red-300 px-4 py-2.5 text-xs font-bold text-red-600 hover:bg-red-50 transition cursor-pointer"
                >
                  Excluir meu cadastro
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setModalUsuarioAberto(false)}
                  className="rounded-lg bg-[#C9C9C9] px-7 py-3 text-sm font-bold text-white hover:bg-gray-400 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="rounded-lg bg-[#0055FF] px-8 py-3 text-sm font-bold text-white hover:bg-blue-700 transition cursor-pointer disabled:opacity-60"
                >
                  Salvar
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function PaginacaoVisual() {
  return (
    <div className="flex items-center justify-end gap-2 mt-6">
      <button
        type="button"
        className="h-9 w-9 rounded-lg bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      {[1, 2, 3, 4].map((num) => (
        <button
          key={num}
          type="button"
          className="h-9 w-9 rounded-lg bg-white text-sm font-medium text-slate-700 hover:bg-blue-600 hover:text-white transition cursor-pointer"
        >
          {num}
        </button>
      ))}
      <button
        type="button"
        className="h-9 w-9 rounded-lg bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
