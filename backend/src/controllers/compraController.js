const { Venda } = require('../model');
const { validarCompra, lerId } = require('../utils/validacao');

// Formato enviado ao navegador (preços como número)
function paraJson(v) {
  return {
    id: v.id,
    dataHora: v.dataHora,
    total: Math.round(v.total * 100) / 100,
    itens: v.itens,
    ...(v.clienteNome !== undefined && {
      cliente: { id: v.idCliente, nome: v.clienteNome, email: v.clienteEmail },
    }),
  };
}

// ----- CLIENTE -----

// POST /api/compras  (só CLIENTE logado)  -> Efetivação da compra a partir do carrinho
// Corpo: { itens: [{ idProduto, quantidade }] }. Tudo numa transação: se algum item não tiver
// estoque, NADA é gravado. Os preços vêm do banco (não do navegador).
async function finalizar(req, res) {
  const { erro, itens } = validarCompra(req.body);
  if (erro) return res.status(400).json({ erro });

  try {
    const idVenda = await Venda.criar(req.session.usuario.id, itens);
    return res.status(201).json(paraJson(await Venda.buscarPorId(idVenda)));
  } catch (err) {
    if (err.codigo === 'PRODUTO_INEXISTENTE') {
      return res.status(409).json({
        erro: 'Um dos produtos do carrinho não existe mais. Atualize o carrinho.',
        idProduto: err.idProduto,
      });
    }
    if (err.codigo === 'ESTOQUE_INSUFICIENTE') {
      return res.status(409).json({ erro: err.message, idProduto: err.idProduto, disponivel: err.disponivel });
    }
    // sessão válida, mas o cadastro do cliente foi apagado em outro lugar
    if (err.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(401).json({ erro: 'Seu cadastro não existe mais. Faça login novamente.' });
    }
    throw err;
  }
}

// GET /api/compras/minhas  (só CLIENTE logado)  -> todas as compras efetivadas do próprio cliente
async function minhas(req, res) {
  const compras = await Venda.listarPorClienteComItens(req.session.usuario.id);
  return res.json(compras.map(paraJson));
}

// ----- ADMIN -----

// GET /api/admin/compras  (só ADMIN)  -> compras de qualquer cliente
async function listarTodas(req, res) {
  const compras = await Venda.listarTodas();
  return res.json(compras.map(paraJson));
}

// DELETE /api/admin/compras/:id  (só ADMIN)  -> exclui a compra de qualquer cliente
// Obs.: excluir a compra NÃO devolve as unidades ao estoque.
async function excluir(req, res) {
  const id = lerId(req.params.id);
  if (!id) return res.status(400).json({ erro: 'Identificador inválido.' });
  if (!(await Venda.excluir(id))) return res.status(404).json({ erro: 'Compra não encontrada.' });
  return res.json({ mensagem: 'Compra excluída.' });
}

module.exports = { finalizar, minhas, listarTodas, excluir };
