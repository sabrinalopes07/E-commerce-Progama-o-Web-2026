import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  Trash2,
  ShieldCheck,
  Truck,
  RefreshCw,
  ShoppingCart,
} from "lucide-react";
import { listarCarrinho, salvarCarrinho } from "../services/databaseService";
import { api, ApiError } from "../services/api";

// usuarioLogado: { id, nome, perfil } quando o cliente tem sessão válida; null para visitante.
// onSessaoExpirada: chamado se o servidor responder 401 ao finalizar (sessão caiu).
// onOpenMinhasCompras: leva o cliente à lista das suas compras depois de comprar.
export default function Carrinho({
  onBackToHome,
  onOpenLogin,
  usuarioLogado = null,
  onSessaoExpirada,
  onOpenMinhasCompras,
}) {
  const [itens, setItens] = useState([]);
  const [mensagemCheckout, setMensagemCheckout] = useState("");
  const [erroCheckout, setErroCheckout] = useState("");
  const [finalizando, setFinalizando] = useState(false);
  const [compraConcluida, setCompraConcluida] = useState(null);

  useEffect(() => {
    setItens(listarCarrinho());
  }, []);

  const atualizarLista = (novaLista) => {
    setItens(novaLista);
    salvarCarrinho(novaLista);
  };

  const alterarQuantidade = (id, delta) => {
    const atualizada = itens
      .map((item) => {
        if (item.id !== id) return item;
        const maxEstoque = Number(item.estoque || 99);
        const novaQtd = Math.max(1, Math.min(item.quantidade + delta, maxEstoque));
        return { ...item, quantidade: novaQtd };
      });
    atualizarLista(atualizada);
  };

  const removerItem = (id) => {
    atualizarLista(itens.filter((item) => item.id !== id));
  };

  const totalItens = itens.reduce((acc, item) => acc + item.quantidade, 0);
  const subtotal = itens.reduce(
    (acc, item) => acc + Number(item.preco) * item.quantidade,
    0
  );
  const freteGratis = subtotal >= 299 || subtotal === 0;
  const valorFrete = freteGratis ? 0 : 19.9;
  const totalGeral = subtotal + valorFrete;

  const formatarMoeda = (valor) =>
    Number(valor).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });

  // Efetiva a compra no servidor (POST /api/compras). Só funciona com sessão de cliente válida.
  const handleFinalizarCompra = async () => {
    if (itens.length === 0 || finalizando) return;

    setErroCheckout("");
    if (!usuarioLogado) {
      setMensagemCheckout("Faça login para concluir seu pedido.");
      return;
    }

    setMensagemCheckout("");
    setFinalizando(true);
    try {
      const compra = await api.finalizarCompra(
        itens.map((item) => ({ idProduto: item.id, quantidade: item.quantidade }))
      );
      atualizarLista([]); // esvazia o carrinho só depois que o servidor confirmou
      setCompraConcluida(compra);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && onSessaoExpirada) {
        onSessaoExpirada();
        return;
      }
      // ex.: 409 "Estoque insuficiente para ..." — o carrinho continua como estava
      setErroCheckout(err.message || "Não foi possível concluir a compra.");
    } finally {
      setFinalizando(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#DCE3EC] text-[#0F172A] px-6 py-8 lg:px-[80px] [font-family:Roboto,sans-serif]">
      <div className="max-w-[1240px] mx-auto">
        {/* Voltar à Página Inicial */}
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 text-[16px] font-bold text-[#1D4ED8] hover:underline mb-4 cursor-pointer"
        >
          <ArrowLeft className="h-6 w-6" />
          <span>Voltar à Página Inicial</span>
        </button>

        {/* Cabeçalho da tela */}
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-8">
          <h1 className="text-[32px] sm:text-[32px] font-extrabold text-[#0F172A] tracking-tight">
            Carrinho de Compras
          </h1>
          <span className="text-sm font-medium text-slate-600">
            {totalItens} {totalItens === 1 ? "item no carrinho" : "itens no carrinho"}
          </span>
        </div>

        {/* Grade principal: Lista à esquerda + Resumo à direita */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-10 items-start">
          {/* Coluna Esquerda */}
          <div>
            {itens.length === 0 ? (
              <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
                <ShoppingCart className="h-10 w-10 text-slate-400 mx-auto mb-3" />
                <p className="text-base font-bold text-[#0F172A] mb-1">
                  Seu carrinho está vazio
                </p>
                <p className="text-sm text-slate-500 mb-5">
                  Adicione produtos da página inicial para visualizar seu pedido aqui.
                </p>
                <button
                  type="button"
                  onClick={onBackToHome}
                  className="rounded-lg bg-[#1D5BF0] px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 transition cursor-pointer"
                >
                  Explorar Produtos
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                {itens.map((item) => {
                  const estoqueBaixo = Number(item.estoque) <= 5;
                  const subtotalItem = Number(item.preco) * item.quantidade;

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 pb-6 border-b border-slate-300/80 last:border-none"
                    >
                      {/* Imagem + Informações */}
                      <div className="flex items-start gap-4 flex-1 min-w-0">
                        <div className="h-20 w-20 rounded-xl bg-white overflow-hidden shrink-0 flex items-center justify-center border border-slate-200/70">
                          {item.imagem ? (
                            <img
                              src={item.imagem}
                              alt={item.nome}
                              className="h-full w-full object-contain p-2"
                            />
                          ) : (
                            <ShoppingCart className="h-6 w-6 text-slate-300" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <h2 className="text-[24px] font-bold text-[#0F172A] leading-snug mb-1">
                            {item.nome}
                          </h2>
                          <p className="text-[16px] text-slate-600 leading-relaxed line-clamp-2 max-w-md mb-1.5">
                            {item.subtitulo}
                          </p>
                          <p
                            className={`text-[12px] font-medium ${
                              estoqueBaixo ? "text-red-500" : "text-slate-500"
                            }`}
                          >
                            {estoqueBaixo
                              ? `Estoque: ${item.estoque} ${
                                  item.estoque === 1
                                    ? "unidade restante"
                                    : "unidades restantes"
                                }`
                              : `Estoque: ${item.estoque} unidades`}
                          </p>
                        </div>
                      </div>

                      {/* Controles de quantidade + Preço + Remover */}
                      <div className="flex items-center justify-between sm:justify-end gap-6 shrink-0">
                        {/* Seletor - 1 + */}
                        <div className="inline-flex items-center rounded-lg bg-white border border-slate-200 overflow-hidden shadow-2xs">
                          <button
                            type="button"
                            onClick={() => alterarQuantidade(item.id, -1)}
                            disabled={item.quantidade <= 1}
                            className="h-8 w-8 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition cursor-pointer"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="w-8 text-center text-[12px] font-bold text-[#0F172A]">
                            {item.quantidade}
                          </span>
                          <button
                            type="button"
                            onClick={() => alterarQuantidade(item.id, 1)}
                            disabled={item.quantidade >= Number(item.estoque)}
                            className="h-8 w-8 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 transition cursor-pointer"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Preço total do item + preço unitário */}
                        <div className="text-right min-w-[92px]">
                          <p className="text-[24px] font-extrabold text-[#0F172A]">
                            {formatarMoeda(subtotalItem)}
                          </p>
                          <p className="text-[12px] text-slate-500">
                            {formatarMoeda(item.preco)} cada
                          </p>
                        </div>

                        {/* Botão Remover */}
                        <button
                          type="button"
                          onClick={() => removerItem(item.id)}
                          title="Remover item"
                          className="h-9 w-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-red-500 hover:bg-red-50 transition cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Selos de garantia abaixo da lista */}
            <div className="flex flex-wrap items-center gap-6 mt-8 pt-4 text-xs font-medium text-slate-700">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-slate-700" />
                <span>Compra 100% Segura</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-slate-700" />
                <span>Frete Expresso para Todo Brasil</span>
              </div>
              <div className="flex items-center gap-2">
                <RefreshCw className="h-4 w-4 text-slate-700" />
                <span>Devolução Fácil em até 7 dias</span>
              </div>
            </div>
          </div>

          {/* Coluna Direita: Resumo do Pedido */}
          <aside className="rounded-2xl bg-white p-7 shadow-sm">
            <h2 className="text-lg font-extrabold text-[#0F172A] mb-6">
              Resumo do Pedido
            </h2>

            <div className="space-y-3 text-sm pb-4 border-b border-slate-200">
              <div className="flex items-center justify-between text-slate-600">
                <span>Subtotal dos itens</span>
                <span className="font-bold text-[#0F172A]">
                  {formatarMoeda(subtotal)}
                </span>
              </div>

              <div className="flex items-center justify-between text-slate-600">
                <span>Frete estimado</span>
                <span className="font-bold text-emerald-600">
                  {freteGratis ? "Grátis" : formatarMoeda(valorFrete)}
                </span>
              </div>
            </div>

            <div className="flex items-baseline justify-between mt-4 mb-6">
              <span className="text-base font-extrabold text-[#0F172A]">
                Total
              </span>
              <span className="text-[24px] font-extrabold text-[#1D5BF0]">
                {formatarMoeda(totalGeral)}
              </span>
            </div>

            <button
              type="button"
              onClick={handleFinalizarCompra}
              disabled={itens.length === 0 || finalizando}
              className="w-full rounded-xl bg-[#1D5BF0] py-3.5 text-[16px]  font-bold text-white hover:bg-blue-700 disabled:opacity-50 transition cursor-pointer shadow-xs"
            >
              {finalizando ? "Finalizando..." : "Finalizar Compra"}
            </button>

            {erroCheckout && (
              <p role="alert" className="mt-4 text-center text-xs font-bold text-red-600">
                {erroCheckout}
              </p>
            )}

            {compraConcluida && (
              <div role="status" className="mt-4 rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-center">
                <p className="text-sm font-extrabold text-emerald-700">
                  Pedido #{compraConcluida.id} realizado com sucesso!
                </p>
                <p className="text-xs text-emerald-700 mt-1">
                  Total dos itens: {formatarMoeda(compraConcluida.total)}
                </p>
                {onOpenMinhasCompras && (
                  <button
                    type="button"
                    onClick={onOpenMinhasCompras}
                    className="mt-2 text-xs font-bold text-[#1D5BF0] hover:underline cursor-pointer"
                  >
                    Ver minhas compras
                  </button>
                )}
              </div>
            )}

            {mensagemCheckout && (
              <p className="mt-4 text-center text-xs font-bold text-blue-700">
                {mensagemCheckout}
              </p>
            )}

            {!usuarioLogado && (
              <div className="mt-4 text-center">
                <p className="text-[12px]  text-slate-600">
                  Você precisa estar logado para finalizar a compra
                </p>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-[#1D5BF0] hover:underline cursor-pointer"
                >
                  <span>Fazer Login</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-500">
              Você pode cancelar ou devolver este pedido em até 7 dias após o
              recebimento. Consulte nossa política de trocas.
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}