const { Produto, Categoria } = require('../model');
const { validarProduto, lerId } = require('../utils/validacao');

// O banco usa nomes como `quantidade` e `id_categoria`; a API devolve sempre este formato.
function paraJson(p) {
  return {
    id: p.id,
    descricao: p.descricao,
    preco: p.preco,
    foto: p.foto === undefined ? null : p.foto,
    quantidade: p.quantidade,
    idCategoria: p.id_categoria === undefined ? undefined : p.id_categoria,
    categoria: p.categoria,
  };
}

const naoEncontrado = (res) => res.status(404).json({ erro: 'Produto não encontrado.' });
const idInvalido = (res) => res.status(400).json({ erro: 'Identificador inválido.' });

// GET /api/produtos  (público)  -> Checklist 4.1 / 4.1.1: página inicial
// Só produtos com estoque (quantidade > 0), com descrição e preço, direto do banco.
async function listarEmEstoque(req, res) {
  const produtos = await Produto.listarEmEstoque();
  return res.json(produtos.map(paraJson));
}

// ----- Abaixo: só ADMIN (Checklist 3.1) -----

// GET /api/admin/produtos  -> consulta: todos os produtos, inclusive os sem estoque
async function listar(req, res) {
  const produtos = await Produto.listar();
  return res.json(produtos.map(paraJson));
}

// GET /api/admin/produtos/:id  -> consulta de um produto
async function buscar(req, res) {
  const id = lerId(req.params.id);
  if (!id) return idInvalido(res);
  const produto = await Produto.buscarPorId(id);
  if (!produto) return naoEncontrado(res);
  return res.json(paraJson(produto));
}

// POST /api/admin/produtos  -> inserção. Corpo: { descricao, preco, quantidade, idCategoria, foto? }
async function criar(req, res) {
  const { erros, dados } = validarProduto(req.body);
  if (Object.keys(erros).length > 0) {
    return res.status(400).json({ erro: 'Dados inválidos. Corrija os campos indicados.', erros });
  }
  if (!(await Categoria.buscarPorId(dados.idCategoria))) {
    return res.status(400).json({ erro: 'Categoria inexistente.', erros: { idCategoria: 'Categoria inexistente.' } });
  }

  const id = await Produto.criar({ ...dados, foto: dados.foto ?? null });
  return res.status(201).json(paraJson(await Produto.buscarPorId(id)));
}

// PUT /api/admin/produtos/:id  -> alteração (envie todos os campos do produto)
async function atualizar(req, res) {
  const id = lerId(req.params.id);
  if (!id) return idInvalido(res);

  const { erros, dados } = validarProduto(req.body);
  if (Object.keys(erros).length > 0) {
    return res.status(400).json({ erro: 'Dados inválidos. Corrija os campos indicados.', erros });
  }

  const atual = await Produto.buscarPorId(id);
  if (!atual) return naoEncontrado(res);
  if (!(await Categoria.buscarPorId(dados.idCategoria))) {
    return res.status(400).json({ erro: 'Categoria inexistente.', erros: { idCategoria: 'Categoria inexistente.' } });
  }

  // Foto não enviada = mantém a que já existe (o painel ainda não envia foto)
  const foto = dados.foto === undefined ? atual.foto : dados.foto;
  await Produto.atualizar(id, { ...dados, foto });
  return res.json(paraJson(await Produto.buscarPorId(id)));
}

// DELETE /api/admin/produtos/:id  -> remoção
async function excluir(req, res) {
  const id = lerId(req.params.id);
  if (!id) return idInvalido(res);

  try {
    const removido = await Produto.excluir(id);
    if (!removido) return naoEncontrado(res);
    return res.json({ mensagem: 'Produto excluído.' });
  } catch (err) {
    // O produto já aparece em alguma venda (venda_produto): o histórico de compras não pode quebrar.
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ erro: 'Este produto já foi vendido e não pode ser excluído.' });
    }
    throw err;
  }
}

module.exports = { listarEmEstoque, listar, buscar, criar, atualizar, excluir };
