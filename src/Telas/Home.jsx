import React, { useEffect, useMemo, useState } from "react";
import { ShoppingBag, Search, User, ShoppingCart } from "lucide-react";
import imgHome from "../Imagens/home.jpg";
import ProdutoCard from "../Telas/ModalBase/ProdutoCard";
import {
  normalizarProduto,
  listarCarrinho,
  adicionarAoCarrinho,
} from "../services/databaseService";
import { api } from "../services/api";

// usuario: { id, nome, perfil } quando há um cliente logado; null para visitante.
// onEditarDados / onOpenMinhasCompras / onSair: ações do cliente logado.
export default function Home({
  onOpenLogin,
  onOpenRegister,
  onOpenCart,
  usuario,
  onEditarDados,
  onOpenMinhasCompras,
  onSair,
}) {
  const [produtosRaw, setProdutosRaw] = useState([]);
  const [erroProdutos, setErroProdutos] = useState("");
  const [carregando, setCarregando] = useState(true);
  const [busca, setBusca] = useState("");
  const [filtroOrdem, setFiltroOrdem] = useState("relevancia");
  const [carrinhoQtd, setCarrinhoQtd] = useState(0);

  const atualizarContadorCarrinho = (itens) => {
    const total = (Array.isArray(itens) ? itens : []).reduce(
      (acc, item) => acc + Number(item.quantidade || 0),
      0
    );
    setCarrinhoQtd(total);
  };

  useEffect(() => {
    let ativo = true;

    async function carregarCatalogo() {
      try {
        setCarregando(true);
        // Produtos em estoque, recuperados do banco de dados (GET /api/produtos)
        const dadosProdutos = await api.listarProdutosEmEstoque();
        if (!ativo) return;
        setProdutosRaw(Array.isArray(dadosProdutos) ? dadosProdutos : []);
        setErroProdutos("");
      } catch (erro) {
        if (ativo) setErroProdutos(erro.message || "Erro ao carregar produtos.");
      } finally {
        if (ativo) atualizarContadorCarrinho(listarCarrinho());
        if (ativo) setCarregando(false);
      }
    }

    carregarCatalogo();
    return () => {
      ativo = false;
    };
  }, []);

  const produtosExibidos = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    const lista = produtosRaw
      .map((item) => normalizarProduto(item))
      .filter((p) => {
        if (p.estoque <= 0) return false;
        if (!termo) return true;
        return (
          p.descricao.toLowerCase().includes(termo) ||
          p.categoriaNome.toLowerCase().includes(termo)
        );
      });

    if (filtroOrdem === "menor_preco") {
      return [...lista].sort((a, b) => a.preco - b.preco);
    }
    if (filtroOrdem === "maior_preco") {
      return [...lista].sort((a, b) => b.preco - a.preco);
    }
    return lista;
  }, [produtosRaw, busca, filtroOrdem]);

  const handleAdicionarCarrinho = (produto) => {
    const novaLista = adicionarAoCarrinho(produto);
    atualizarContadorCarrinho(novaLista);
  };

  return (
    <div className="min-h-screen bg-[#EBF0F7] [font-family:Roboto,sans-serif]">
      {/* Barra superior promocional */}
      <div className="bg-[#0F172A] text-white text-center text-xs py-2 px-4">
        Frete grátis para todo o Brasil em compras acima de R$ 299! Aproveite!
      </div>

      {/* Navbar */}
      <header className="bg-white border-b border-gray-200 px-6 lg:px-[80px] py-5">
        <div className="w-full flex items-center justify-between gap-4">
          {/* Logo + Busca */}
          <div className="flex items-center flex-1 min-w-0">
            {/* Logo */}
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="flex items-center gap-2 font-bold text-gray-900 text-base cursor-pointer shrink-0"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                <ShoppingBag className="h-5 w-5" />
              </span>

              <span className="text-2xl">LojaOnline</span>
            </button>

            {/* Busca */}
            <div className="hidden md:flex items-center gap-2 bg-[#F8FAFC] rounded-lg px-3 py-2 w-[420px] h-[42px] border border-[#E2E8F0] md:ml-[104px]">
              <Search className="h-4 w-4 text-[#475569] shrink-0" />

              <input
                type="text"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar produtos, marcas e categorias..."
                className="bg-transparent text-sm text-[#0F172A] placeholder:text-[#94A3B8] w-full focus:outline-none"
              />
            </div>
          </div>

          {/* Direita: Entrar, Cadastre-se, Carrinho (ou, logado: nome, minhas compras, editar dados, sair) */}
          <div className="flex items-center gap-7 shrink-0">
            {usuario ? (
              <>
                <span className="flex items-center gap-1 text-[#0F172A] font-bold">
                  <User className="h-5 w-5" strokeWidth={2.5} />
                  <span>Olá, {usuario.nome}</span>
                </span>

                {onOpenMinhasCompras && (
                  <button
                    type="button"
                    onClick={onOpenMinhasCompras}
                    className="text-[#0F172A] hover:text-blue-600 transition cursor-pointer px-2 py-1.5 font-bold"
                  >
                    Minhas compras
                  </button>
                )}

                {onEditarDados && (
                  <button
                    type="button"
                    onClick={onEditarDados}
                    className="rounded-lg bg-[#EFF4FF] px-4 py-2 text-[#0052FF] hover:bg-blue-100 transition cursor-pointer font-bold"
                  >
                    Editar meus dados
                  </button>
                )}

                <button
                  type="button"
                  onClick={onSair}
                  className="text-[#0F172A] hover:text-red-600 transition cursor-pointer px-2 py-1.5 font-bold"
                >
                  Sair
                </button>
              </>
            ) : (
              <>
                {/* Entrar */}
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="flex items-center gap-1 text-[#0F172A] hover:text-blue-600 transition cursor-pointer px-2 py-1.5 font-bold"
                >
                  <User className="h-5 w-5" strokeWidth={2.5} />
                  <span>Entrar</span>
                </button>

                {/* Cadastre-se */}
                <button
                  type="button"
                  onClick={onOpenRegister}
                  className="rounded-lg bg-[#EFF4FF] px-4 py-2 text-[#0052FF] hover:bg-blue-100 transition cursor-pointer font-bold"
                >
                  <span>Cadastre-se</span>
                </button>
              </>
            )}

            <span className="h-5 w-[1px] bg-gray-300" />

            {/* Carrinho */}
            <button
              type="button"
              onClick={onOpenCart}
              className="relative flex items-center gap-2 text-[#0F172A] hover:text-blue-600 transition cursor-pointer px-2 py-1.5 font-bold"
            >
              <ShoppingCart className="h-5 w-5" strokeWidth={2.5} />
              <span>Carrinho</span>
              {carrinhoQtd > 0 && (
                <span className="ml-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#0052FF] px-1.5 text-[11px] font-extrabold text-white">
                  {carrinhoQtd}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Banner Hero */}
      <section className="w-full grid grid-cols-1 lg:grid-cols-2 bg-white">
        {/* Lado Esquerdo: Textos promocionais */}
        <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:pl-[80px] lg:pr-16">
          <span className="w-fit rounded-md bg-[#EFF4FF] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#0052FF] mb-4">
            SEMANA BLACK FRIDAY
          </span>

          <h1 className="text-4xl sm:text-5xl font-extrabold text-[#0F172A] leading-tight tracking-tight mb-4">
            Ofertas Imperdíveis com até 50% OFF
          </h1>

          <p className="text-base sm:text-lg text-gray-600 leading-relaxed max-w-xl mb-4">
            Equipe sua casa, renove seu guarda-roupa ou garanta os melhores
            eletrônicos com as facilidades do Pix e parcelamento em até 12x.
          </p>

          <p className="text-xs text-gray-400">
            Promoção válida de 02/11 a 27/11/2026. Descontos aplicados sobre
            preço original.
          </p>
        </div>

        {/* Lado Direito: Imagem do banner */}
        <div className="relative flex items-center justify-center h-[320px] lg:h-[520px] w-full overflow-hidden bg-gradient-to-br from-sky-200 via-amber-100 to-amber-200">
          {imgHome ? (
            <img
              src={imgHome}
              alt="Produtos em destaque da Semana Black Friday"
              className="h-full w-full object-cover object-center"
            />
          ) : null}
        </div>
      </section>

      {/* Seção Mais Procurados do Momento */}
      <section className="w-full bg-[#DCE3EC] px-6 py-10 lg:px-[80px]">
        <div className="w-full">
          {/* Cabeçalho da seção */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl sm:text-[28px] font-extrabold text-[#0F172A] tracking-tight">
                Mais Procurados do Momento
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Confira as novidades selecionadas para você com estoque
                garantido e entrega rápida.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <label
                htmlFor="filtro-produtos"
                className="text-xs font-medium text-slate-600"
              >
                Filtrar por
              </label>
              <select
                id="filtro-produtos"
                value={filtroOrdem}
                onChange={(e) => setFiltroOrdem(e.target.value)}
                className="bg-transparent text-xs font-bold text-[#0F172A] focus:outline-none cursor-pointer pr-1"
              >
                <option value="relevancia">Relevância</option>
                <option value="menor_preco">Menor preço</option>
                <option value="maior_preco">Maior preço</option>
              </select>
            </div>
          </div>

          {/* Grade de produtos */}
          {carregando ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,300px))] justify-between gap-6">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="w-[300px] h-[430px] rounded-xl bg-white/70 animate-pulse border border-slate-200"
                />
              ))}
            </div>
          ) : erroProdutos ? (
            <div role="alert" className="rounded-xl bg-red-50 border border-red-200 p-8 text-center text-sm text-red-700">
              Não foi possível carregar os produtos: {erroProdutos}
            </div>
          ) : produtosExibidos.length === 0 ? (
            <div className="rounded-xl bg-white p-8 text-center text-sm text-slate-600">
              Nenhum produto disponível em estoque encontrado.
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,300px))] justify-between gap-6">
              {produtosExibidos.map((produto) => (
                <ProdutoCard
                  key={produto.id}
                  produto={produto}
                  onAddCart={handleAdicionarCarrinho}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
