const { Venda, Produto } = require('../model');
const { validarPeriodo } = require('../utils/validacao');

// Relatórios gerenciais: todas as rotas são exclusivas do ADMIN.

const arredondar = (n) => Math.round(Number(n) * 100) / 100;

// GET /api/admin/relatorios/compras-por-cliente
// Um item por cliente: { id, nome, email, quantidadeCompras, total }
async function comprasPorCliente(req, res) {
  const linhas = await Venda.relatorioComprasPorCliente();
  return res.json(linhas.map((l) => ({ ...l, total: arredondar(l.total) })));
}

// GET /api/admin/relatorios/sem-estoque
// Produtos com quantidade igual a zero: { id, descricao, quantidade, categoria, ... }
async function semEstoque(req, res) {
  const produtos = await Produto.listarSemEstoque();
  return res.json(
    produtos.map((p) => ({
      id: p.id,
      descricao: p.descricao,
      preco: p.preco,
      quantidade: p.quantidade,
      categoria: p.categoria,
    }))
  );
}

// GET /api/admin/relatorios/valor-por-dia?inicio=AAAA-MM-DD&fim=AAAA-MM-DD
// Resposta: { inicio, fim, totalGeral, dias: [{ dia, quantidadeCompras, total }] } (só dias com compras)
async function valorPorDia(req, res) {
  const { erro, inicio, fim } = validarPeriodo(req.query);
  if (erro) return res.status(400).json({ erro });

  const dias = (await Venda.relatorioValorPorDia(inicio, fim)).map((d) => ({ ...d, total: arredondar(d.total) }));
  const totalGeral = arredondar(dias.reduce((soma, d) => soma + d.total, 0));
  return res.json({ inicio, fim, totalGeral, dias });
}

module.exports = { comprasPorCliente, semEstoque, valorPorDia };
