// Validação dos dados enviados pelo front-end. Nunca confie só na validação do navegador:
// o servidor valida de novo.

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REGEX_LOGIN = /^[A-Za-z0-9_.-]+$/;
const REGEX_TELEFONE = /^[0-9 ()+-]{8,20}$/;

const texto = (v) => (typeof v === 'string' ? v.trim() : '');

// Retorna { erros, dados }.
// `erros` é um objeto { campo: 'mensagem' } (vazio = tudo certo).
// `dados` já vem limpo (sem espaços nas pontas) e só com os campos que o cadastro aceita.
function validarCadastroCliente(body = {}) {
  const erros = {};

  const nome = texto(body.nome);
  const endereco = texto(body.endereco);
  const email = texto(body.email);
  const login = texto(body.login);
  const telefone = texto(body.telefone);
  const formaPagamento = texto(body.formaPagamento);
  const senha = typeof body.senha === 'string' ? body.senha : '';

  if (nome.length < 3 || nome.length > 100) erros.nome = 'Informe o nome completo (3 a 100 caracteres).';
  if (endereco.length < 5 || endereco.length > 255) erros.endereco = 'Informe o endereço (5 a 255 caracteres).';
  if (!REGEX_EMAIL.test(email) || email.length > 120) erros.email = 'Informe um e-mail válido.';

  if (login.length < 3 || login.length > 50 || !REGEX_LOGIN.test(login)) {
    erros.login = 'O usuário deve ter de 3 a 50 caracteres: letras, números, ponto, hífen ou sublinhado.';
  }

  // bcrypt só considera os primeiros 72 bytes da senha
  if (senha.length < 6 || Buffer.byteLength(senha, 'utf8') > 72) {
    erros.senha = 'A senha deve ter entre 6 e 72 caracteres.';
  }

  if (telefone && !REGEX_TELEFONE.test(telefone)) erros.telefone = 'Telefone inválido.';
  if (formaPagamento.length > 30) erros.formaPagamento = 'Forma de pagamento inválida.';

  return {
    erros,
    dados: {
      nome,
      endereco,
      email,
      login,
      senha,
      telefone: telefone || null,
      formaPagamento: formaPagamento || null,
    },
  };
}

// Alteração dos dados pessoais: só valida os campos que vieram no corpo.
// O que não for enviado continua como está no banco. O login NÃO pode ser alterado por aqui.
// A senha só é alterada se vier preenchida (vazia = manter a atual).
function validarAtualizacaoCliente(body = {}) {
  const erros = {};
  const dados = {};

  if (body.nome !== undefined) {
    const nome = texto(body.nome);
    if (nome.length < 3 || nome.length > 100) erros.nome = 'Informe o nome completo (3 a 100 caracteres).';
    else dados.nome = nome;
  }

  if (body.endereco !== undefined) {
    const endereco = texto(body.endereco);
    if (endereco.length < 5 || endereco.length > 255) erros.endereco = 'Informe o endereço (5 a 255 caracteres).';
    else dados.endereco = endereco;
  }

  if (body.email !== undefined) {
    const email = texto(body.email);
    if (!REGEX_EMAIL.test(email) || email.length > 120) erros.email = 'Informe um e-mail válido.';
    else dados.email = email;
  }

  if (body.telefone !== undefined) {
    const telefone = texto(body.telefone);
    if (telefone && !REGEX_TELEFONE.test(telefone)) erros.telefone = 'Telefone inválido.';
    else dados.telefone = telefone || null;
  }

  if (body.formaPagamento !== undefined) {
    const formaPagamento = texto(body.formaPagamento);
    if (formaPagamento.length > 30) erros.formaPagamento = 'Forma de pagamento inválida.';
    else dados.formaPagamento = formaPagamento || null;
  }

  if (body.senha !== undefined && body.senha !== '') {
    const senha = typeof body.senha === 'string' ? body.senha : '';
    if (senha.length < 6 || Buffer.byteLength(senha, 'utf8') > 72) erros.senha = 'A senha deve ter entre 6 e 72 caracteres.';
    else dados.senha = senha;
  }

  return { erros, dados };
}

// Alteração dos dados pessoais do ADMINISTRADOR: mesmas regras do cliente (nome, endereço, e-mail,
// telefone e senha), só que sem forma de pagamento. O login também não pode ser alterado.
function validarAtualizacaoAdmin(body = {}) {
  const { erros, dados } = validarAtualizacaoCliente(body);
  delete erros.formaPagamento;
  delete dados.formaPagamento;
  return { erros, dados };
}

// ----- Categorias -----
function validarCategoria(body = {}) {
  const erros = {};
  const nome = texto(body.nome);
  if (nome.length < 2 || nome.length > 80) erros.nome = 'Informe o nome da categoria (2 a 80 caracteres).';
  return { erros, dados: { nome } };
}

// ----- Produtos -----
const PRECO_MAXIMO = 99999999.99; // DECIMAL(10,2)
const QUANTIDADE_MAXIMA = 1000000;

// Aceita número ou texto numérico ("12.5"), pois o formulário do navegador envia texto.
function paraNumero(valor) {
  if (typeof valor === 'number') return valor;
  if (typeof valor === 'string' && valor.trim() !== '') return Number(valor);
  return NaN;
}

// Aceita os nomes `quantidade`/`idCategoria` (padrão da API) e também `estoque`/`categoriaId`.
function validarProduto(body = {}) {
  const erros = {};

  const descricao = texto(body.descricao);
  if (descricao.length < 1 || descricao.length > 255) erros.descricao = 'Informe a descrição (1 a 255 caracteres).';

  const preco = paraNumero(body.preco);
  if (!Number.isFinite(preco) || preco < 0 || preco > PRECO_MAXIMO) {
    erros.preco = 'Informe um preço válido (zero ou mais).';
  }

  const quantidade = paraNumero(body.quantidade !== undefined ? body.quantidade : body.estoque);
  if (!Number.isInteger(quantidade) || quantidade < 0 || quantidade > QUANTIDADE_MAXIMA) {
    erros.quantidade = 'Informe uma quantidade em estoque inteira (zero ou mais).';
  }

  const idCategoria = paraNumero(body.idCategoria !== undefined ? body.idCategoria : body.categoriaId);
  if (!Number.isInteger(idCategoria) || idCategoria < 1) erros.idCategoria = 'Escolha uma categoria.';

  // foto é opcional; `undefined` = não enviada (na alteração, mantém a foto atual)
  let foto;
  if (body.foto !== undefined) {
    const f = texto(body.foto);
    if (f.length > 255) erros.foto = 'Caminho da foto muito longo.';
    else foto = f || null;
  }

  return {
    erros,
    dados: { descricao, preco: Math.round(preco * 100) / 100, quantidade, idCategoria, foto },
  };
}

// Id vindo da URL (/produtos/:id). Devolve null se não for um inteiro positivo.
function lerId(valor) {
  return /^[0-9]{1,10}$/.test(String(valor)) && Number(valor) > 0 ? Number(valor) : null;
}

// ----- Compra (carrinho) -----
// Corpo: { itens: [{ idProduto, quantidade }] }. O PREÇO nunca vem do navegador: o servidor lê do banco.
// Itens repetidos do mesmo produto são somados. A lista sai ordenada por produto (evita deadlock no banco).
const MAX_ITENS_COMPRA = 100;

function validarCompra(body = {}) {
  if (!Array.isArray(body.itens) || body.itens.length === 0) {
    return { erro: 'O carrinho está vazio.' };
  }
  if (body.itens.length > MAX_ITENS_COMPRA) {
    return { erro: `O carrinho aceita no máximo ${MAX_ITENS_COMPRA} itens por compra.` };
  }

  const somados = new Map();
  for (const item of body.itens) {
    const idProduto = paraNumero(item && item.idProduto);
    const quantidade = paraNumero(item && item.quantidade);
    if (!Number.isInteger(idProduto) || idProduto < 1) return { erro: 'Item do carrinho inválido (produto).' };
    if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > QUANTIDADE_MAXIMA) {
      return { erro: 'Item do carrinho inválido (quantidade deve ser um inteiro maior que zero).' };
    }
    somados.set(idProduto, (somados.get(idProduto) || 0) + quantidade);
  }

  const itens = [...somados.entries()]
    .map(([idProduto, quantidade]) => ({ idProduto, quantidade }))
    .sort((a, b) => a.idProduto - b.idProduto);
  return { itens };
}

// ----- Relatório "valor recebido por dia": período AAAA-MM-DD .. AAAA-MM-DD -----
function dataValida(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const d = new Date(texto + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto; // rejeita 2026-02-31
}

function validarPeriodo({ inicio, fim } = {}) {
  if (!dataValida(inicio) || !dataValida(fim)) {
    return { erro: 'Informe as datas inicial e final no formato AAAA-MM-DD.' };
  }
  if (inicio > fim) return { erro: 'A data inicial não pode ser depois da data final.' };
  return { inicio, fim };
}

module.exports = {
  validarCompra,
  validarPeriodo,
  validarCadastroCliente,
  validarAtualizacaoCliente,
  validarAtualizacaoAdmin,
  validarCategoria,
  validarProduto,
  lerId,
};
