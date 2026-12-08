const { Categoria } = require('../model');
const { validarCategoria, lerId } = require('../utils/validacao');

const naoEncontrada = (res) => res.status(404).json({ erro: 'Categoria não encontrada.' });
const idInvalido = (res) => res.status(400).json({ erro: 'Identificador inválido.' });
const nomeRepetido = (res) =>
  res.status(409).json({
    erro: 'Já existe uma categoria com este nome.',
    erros: { nome: 'Já existe uma categoria com este nome.' },
  });

// Todas as rotas daqui são exclusivas do ADMIN (Checklist 3.2).

// GET /api/admin/categorias  -> consulta
async function listar(req, res) {
  return res.json(await Categoria.listar());
}

// GET /api/admin/categorias/:id  -> consulta de uma categoria
async function buscar(req, res) {
  const id = lerId(req.params.id);
  if (!id) return idInvalido(res);
  const categoria = await Categoria.buscarPorId(id);
  if (!categoria) return naoEncontrada(res);
  return res.json(categoria);
}

// POST /api/admin/categorias  -> inserção. Corpo: { nome }
async function criar(req, res) {
  const { erros, dados } = validarCategoria(req.body);
  if (Object.keys(erros).length > 0) {
    return res.status(400).json({ erro: 'Dados inválidos. Corrija os campos indicados.', erros });
  }
  if (await Categoria.buscarPorNome(dados.nome)) return nomeRepetido(res);

  const id = await Categoria.criar(dados);
  return res.status(201).json({ id, nome: dados.nome });
}

// PUT /api/admin/categorias/:id  -> alteração. Corpo: { nome }
async function atualizar(req, res) {
  const id = lerId(req.params.id);
  if (!id) return idInvalido(res);

  const { erros, dados } = validarCategoria(req.body);
  if (Object.keys(erros).length > 0) {
    return res.status(400).json({ erro: 'Dados inválidos. Corrija os campos indicados.', erros });
  }
  if (!(await Categoria.buscarPorId(id))) return naoEncontrada(res);

  // Outra categoria (com id diferente) já usa esse nome?
  const existente = await Categoria.buscarPorNome(dados.nome);
  if (existente && existente.id !== id) return nomeRepetido(res);

  await Categoria.atualizar(id, dados);
  return res.json({ id, nome: dados.nome });
}

// DELETE /api/admin/categorias/:id  -> remoção (bloqueada se ainda houver produtos nela)
async function excluir(req, res) {
  const id = lerId(req.params.id);
  if (!id) return idInvalido(res);

  try {
    const removida = await Categoria.excluir(id);
    if (!removida) return naoEncontrada(res);
    return res.json({ mensagem: 'Categoria excluída.' });
  } catch (err) {
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({
        erro: 'Não é possível excluir: ainda existem produtos nesta categoria. Mude ou exclua os produtos primeiro.',
      });
    }
    throw err;
  }
}

module.exports = { listar, buscar, criar, atualizar, excluir };
