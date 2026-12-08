import React, { useEffect, useState } from "react";
import { ArrowLeft, Package } from "lucide-react";
import { api, ApiError } from "../services/api";

const formatarMoeda = (valor) =>
  Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const formatarDataHora = (iso) =>
  new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

// Área exclusiva do cliente: todas as compras efetivadas do cliente logado (GET /api/compras/minhas).
// onSessaoExpirada: chamado se o servidor responder 401/403 (sessão caiu).
export default function MinhasCompras({ onBackToHome, onSessaoExpirada }) {
  const [compras, setCompras] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    api
      .minhasCompras()
      .then((lista) => ativo && setCompras(lista))
      .catch((err) => {
        if (!ativo) return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403) && onSessaoExpirada) {
          onSessaoExpirada();
          return;
        }
        setErro(err.message || "Não foi possível carregar suas compras.");
      })
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-[#DCE3EC] text-[#0F172A] px-6 py-8 lg:px-[80px] [font-family:Roboto,sans-serif]">
      <div className="max-w-[1240px] mx-auto">
        <button
          type="button"
          onClick={onBackToHome}
          className="inline-flex items-center gap-2 text-[16px] font-bold text-[#1D4ED8] hover:underline mb-4 cursor-pointer"
        >
          <ArrowLeft className="h-6 w-6" />
          <span>Voltar à Página Inicial</span>
        </button>

        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-8">
          <h1 className="text-[32px] font-extrabold text-[#0F172A] tracking-tight">
            Minhas compras
          </h1>
          {!carregando && !erro && (
            <span className="text-sm font-medium text-slate-600">
              {compras.length} {compras.length === 1 ? "compra efetivada" : "compras efetivadas"}
            </span>
          )}
        </div>

        {carregando && <p className="text-slate-600">Carregando suas compras...</p>}

        {erro && (
          <p role="alert" className="rounded-xl bg-red-50 border border-red-200 px-5 py-4 text-sm text-red-700">
            {erro}
          </p>
        )}

        {!carregando && !erro && compras.length === 0 && (
          <div className="rounded-2xl bg-white p-10 text-center shadow-sm">
            <Package className="h-10 w-10 text-slate-400 mx-auto mb-3" />
            <p className="text-base font-bold mb-1">Você ainda não fez nenhuma compra</p>
            <p className="text-sm text-slate-500 mb-5">
              Quando você finalizar um pedido, ele aparece aqui.
            </p>
            <button
              type="button"
              onClick={onBackToHome}
              className="rounded-lg bg-[#1D5BF0] px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700 transition cursor-pointer"
            >
              Explorar Produtos
            </button>
          </div>
        )}

        <div className="space-y-6">
          {compras.map((compra) => (
            <article key={compra.id} className="rounded-2xl bg-white p-6 shadow-sm">
              <header className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <h2 className="text-lg font-extrabold">Pedido #{compra.id}</h2>
                  <p className="text-sm text-slate-500">{formatarDataHora(compra.dataHora)}</p>
                </div>
                <p className="text-[22px] font-extrabold text-[#1D5BF0]">
                  {formatarMoeda(compra.total)}
                </p>
              </header>

              <table className="w-full text-left text-sm mt-3">
                <thead>
                  <tr className="text-slate-500">
                    <th className="py-2 font-medium">Produto</th>
                    <th className="py-2 font-medium text-right">Qtd.</th>
                    <th className="py-2 font-medium text-right">Preço unit.</th>
                    <th className="py-2 font-medium text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {compra.itens.map((item) => (
                    <tr key={item.idProduto}>
                      <td className="py-2.5">{item.descricao}</td>
                      <td className="py-2.5 text-right">{item.quantidade}</td>
                      <td className="py-2.5 text-right">{formatarMoeda(item.preco)}</td>
                      <td className="py-2.5 text-right font-bold">{formatarMoeda(item.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
