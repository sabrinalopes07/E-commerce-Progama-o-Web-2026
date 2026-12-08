import React from "react";
import { ShoppingCart, Star } from "lucide-react";

export default function ProdutoCard({ produto, onAddCart }) {
  const estoqueBaixo = produto.estoque > 0 && produto.estoque <= 5;

  const textoEstoque = estoqueBaixo
    ? `${produto.estoque} ${produto.estoque === 1 ? "UNIDADE RESTANTE" : "UNIDADES RESTANTES"}`
    : `${produto.estoque} ${produto.estoque === 1 ? "UNIDADE" : "UNIDADES"}`;

  const precoFormatado = produto.preco.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  const estrelasCheias = Math.round(produto.nota);

  return (
    <article className= "w-[300px] h-[430px] shrink-0 bg-white rounded-xl border border-slate-200/80 p-4 flex flex-col justify-between shadow-[0_1px_3px_rgba(15,23,42,0.05)] hover:shadow-md transition">
      <div>
        {/* Área da imagem */}
        <div className="w-full aspect-[4/3] rounded-lg bg-[#F1F5F9] overflow-hidden flex items-center justify-center mb-3.5">
          {produto.imagem ? (
            <img
              src={produto.imagem}
              alt={produto.descricao}
              className="h-full w-full object-contain p-3"
            />
          ) : (
            <span className="text-xs font-medium text-slate-400">
              Sem imagem
            </span>
          )}
        </div>

        {/* Categoria + Badge de estoque */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[12px] font-bold tracking-wider uppercase text-slate-400 truncate">
            {produto.categoriaNome}
          </span>

          <span
            className={`shrink-0 rounded px-2 py-0.5 text-[12px] font-extrabold uppercase tracking-wide ${
              estoqueBaixo
                ? "bg-rose-100 text-rose-600"
                : "bg-emerald-100 text-emerald-700"
            }`}
          >
            {textoEstoque}
          </span>
        </div>

        {/* Descrição / Nome do produto */}
        <h3 className="text-[24px] font-bold text-[#0F172A] leading-snug line-clamp-2 min-h-[42px] mb-2">
          {produto.descricao}
        </h3>

        {/* Avaliações */}
        <div className="flex items-center gap-1.5 mb-3">
          <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map((estrela) => (
              <Star
                key={estrela}
                className={`h-3.5 w-3.5 ${
                  estrela <= estrelasCheias
                    ? "fill-amber-400 text-amber-400"
                    : "text-slate-300"
                }`}
              />
            ))}
          </div>
          <span className="text-[12px] text-slate-400">
            {produto.avaliacoes} avaliações verificadas
          </span>
        </div>
      </div>

      {/* Preço + Botão Adicionar ao Carrinho */}
      <div>
        <p className="text-[18px] font-extrabold text-[#0F172A] mb-3.5">
          {precoFormatado}
        </p>

        <button
          type="button"
          onClick={() => onAddCart?.(produto)}
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-blue-600 bg-white py-2.5 px-4 text-[12px] font-bold text-blue-600 hover:bg-blue-50 transition cursor-pointer"
        >
          <ShoppingCart className="h-4 w-4" strokeWidth={2.2} />
          <span>Adicionar ao Carrinho</span>
        </button>
      </div>
    </article>
  );
}