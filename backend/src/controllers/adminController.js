const bcrypt = require('bcryptjs');
const { Administrador, Usuario } = require('../model');
const { validarAtualizacaoAdmin } = require('../utils/validacao');
const { destruirSessao } = require('../middleware/auth');

// GET /api/admin/me  (só ADMIN logado)
// Dados do próprio administrador (sem a senha). Também serve para provar o bloqueio de acesso
// cruzado: um CLIENTE logado recebe 403 aqui.
async function meusDados(req, res) {
  const admin = await Administrador.buscarPorId(req.session.usuario.id);
  if (!admin) return res.status(404).json({ erro: 'Cadastro não encontrado.' });
  return res.json(admin);
}

// PUT /api/admin/me  (só ADMIN logado)  -> Checklist 3.3: alteração dos dados pessoais
// O id vem SEMPRE da sessão: o administrador só altera o próprio cadastro. O login não muda.
// Envie só o que mudou: { nome, email, telefone, endereco, senha? } (senha vazia = manter a atual).
async function atualizar(req, res) {
  const { erros, dados } = validarAtualizacaoAdmin(req.body);
  if (Object.keys(erros).length > 0) {
    return res.status(400).json({ erro: 'Dados inválidos. Corrija os campos indicados.', erros });
  }
  if (Object.keys(dados).length === 0) {
    return res.status(400).json({ erro: 'Nenhum dado para atualizar.' });
  }

  const { senha, ...campos } = dados;
  if (senha) campos.senhaHash = await bcrypt.hash(senha, 10);

  const id = req.session.usuario.id;
  await Administrador.atualizar(id, campos);

  const atualizado = await Administrador.buscarPorId(id);
  if (!atualizado) return res.status(404).json({ erro: 'Cadastro não encontrado.' });

  req.session.usuario.nome = atualizado.nome; // mantém o nome da sessão em dia
  return res.json(atualizado);
}

// DELETE /api/admin/me  (só ADMIN logado)  -> Checklist 3.3: exclusão do próprio cadastro
// Corpo: { senha }. Pedimos a senha para confirmar (mesma regra do cliente) e encerramos a sessão.
// Atenção: administradores só são criados direto no banco (npm run criar-admin).
async function excluir(req, res) {
  const senha = req.body && req.body.senha;
  if (typeof senha !== 'string' || !senha) {
    return res.status(400).json({ erro: 'Informe sua senha para confirmar a exclusão.' });
  }

  const id = req.session.usuario.id;
  const admin = await Administrador.buscarPorId(id);
  if (!admin) {
    await destruirSessao(req, res);
    return res.status(404).json({ erro: 'Cadastro não encontrado.' });
  }

  const usuario = await Usuario.buscarPorLogin(admin.login); // traz o hash da senha
  if (!usuario || !(await bcrypt.compare(senha, usuario.senha))) {
    return res.status(403).json({ erro: 'Senha incorreta.' });
  }

  await Administrador.excluir(id);
  await destruirSessao(req, res);
  return res.json({ mensagem: 'Cadastro excluído.' });
}

module.exports = { meusDados, atualizar, excluir };
