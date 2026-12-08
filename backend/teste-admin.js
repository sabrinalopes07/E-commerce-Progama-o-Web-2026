// Teste da área do ADMINISTRADOR (checklist 3.1, 3.2, 3.3) e da página inicial (4.1).
// Rode com: npm run teste-admin   (precisa do MySQL ligado e do .env configurado)
// Cria um admin, um cliente, categorias e produtos de teste e apaga tudo no final.
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const app = require('./src/app');
const { pool } = require('./src/model');

let base;
let falhas = 0;

// Mini "navegador": guarda o cookie de sessão entre as requisições
function criarNavegador() {
  let cookie = '';
  return async function chamar(metodo, caminho, corpo) {
    const res = await fetch(base + caminho, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    let json = null;
    try { json = await res.json(); } catch { /* sem corpo */ }
    return { status: res.status, json };
  };
}

async function passo(descricao, fn) {
  try {
    await fn();
    console.log('  ok  ', descricao);
  } catch (err) {
    falhas++;
    console.log('  FALHOU', descricao, '\n        ', err.message.split('\n')[0]);
  }
}

async function main() {
  const servidor = app.listen(0);
  base = `http://127.0.0.1:${servidor.address().port}`;

  const sufixo = Date.now();
  const senha = 'senha123';
  const loginAdmin = 'adm_' + sufixo;
  const loginAdmin2 = 'adm2_' + sufixo; // admin usado no teste de excluir o próprio cadastro
  const loginCliente = 'cli_' + sufixo;
  const nomeCat = 'Cat Teste ' + sufixo;
  const noBanco = async (sql, params) => (await pool.query(sql, params))[0];

  const hash = await bcrypt.hash(senha, 10);
  const criarAdmin = async (login) => {
    const [r] = await pool.query(
      'INSERT INTO usuario (nome, endereco, email, login, senha) VALUES (?, ?, ?, ?, ?)',
      ['Admin Teste', 'Sede da loja', 'adm@teste.com', login, hash]
    );
    await pool.query('INSERT INTO adm (id) VALUES (?)', [r.insertId]);
    return r.insertId;
  };
  const idAdmin = await criarAdmin(loginAdmin);
  const idAdmin2 = await criarAdmin(loginAdmin2);

  const anonimo = criarNavegador();
  const admin = criarNavegador();
  const admin2 = criarNavegador();
  const cliente = criarNavegador();
  let idCat;
  let idProd;
  let idProdSemEstoque;

  try {
    // cliente comum, para provar o bloqueio de acesso
    assert.equal((await anonimo('POST', '/api/clientes', {
      nome: 'Maria da Silva', endereco: 'Rua das Flores, 100', email: 'maria@teste.com', login: loginCliente, senha,
    })).status, 201);
    assert.equal((await cliente('POST', '/api/auth/login', { login: loginCliente, senha })).status, 200);
    assert.equal((await admin('POST', '/api/auth/login', { login: loginAdmin, senha })).status, 200);
    assert.equal((await admin2('POST', '/api/auth/login', { login: loginAdmin2, senha })).status, 200);

    console.log('\n[Controle de acesso]');
    const rotasAdmin = [
      ['GET', '/api/admin/produtos'], ['POST', '/api/admin/produtos'], ['PUT', '/api/admin/produtos/1'], ['DELETE', '/api/admin/produtos/1'],
      ['GET', '/api/admin/categorias'], ['POST', '/api/admin/categorias'], ['PUT', '/api/admin/categorias/1'], ['DELETE', '/api/admin/categorias/1'],
      ['PUT', '/api/admin/me'], ['DELETE', '/api/admin/me'],
    ];
    await passo('sem sessão: todas as rotas do admin -> 401', async () => {
      for (const [m, c] of rotasAdmin) assert.equal((await anonimo(m, c, {})).status, 401, `${m} ${c}`);
    });
    await passo('cliente logado: todas as rotas do admin -> 403', async () => {
      for (const [m, c] of rotasAdmin) assert.equal((await cliente(m, c, {})).status, 403, `${m} ${c}`);
    });

    console.log('\n[Categorias: inserir, consultar, alterar]');
    await passo('nome inválido -> 400', async () => {
      const r = await admin('POST', '/api/admin/categorias', { nome: 'a' });
      assert.equal(r.status, 400);
      assert.ok(r.json.erros.nome);
    });
    await passo('inserir -> 201 e existe NO BANCO', async () => {
      const r = await admin('POST', '/api/admin/categorias', { nome: nomeCat });
      assert.equal(r.status, 201);
      idCat = r.json.id;
      assert.equal((await noBanco('SELECT nome FROM categoria WHERE id = ?', [idCat]))[0].nome, nomeCat);
    });
    await passo('nome repetido -> 409', async () => {
      assert.equal((await admin('POST', '/api/admin/categorias', { nome: nomeCat.toUpperCase() })).status, 409);
    });
    await passo('consultar lista e uma categoria; id inexistente -> 404; id inválido -> 400', async () => {
      const lista = await admin('GET', '/api/admin/categorias');
      assert.equal(lista.status, 200);
      assert.ok(lista.json.some((c) => c.id === idCat));
      assert.equal((await admin('GET', `/api/admin/categorias/${idCat}`)).json.nome, nomeCat);
      assert.equal((await admin('GET', '/api/admin/categorias/999999999')).status, 404);
      assert.equal((await admin('GET', '/api/admin/categorias/abc')).status, 400);
    });
    await passo('alterar -> 200 e o BANCO muda', async () => {
      const novo = nomeCat + ' (ed)';
      assert.equal((await admin('PUT', `/api/admin/categorias/${idCat}`, { nome: novo })).status, 200);
      assert.equal((await noBanco('SELECT nome FROM categoria WHERE id = ?', [idCat]))[0].nome, novo);
      assert.equal((await admin('PUT', '/api/admin/categorias/999999999', { nome: 'Qualquer' })).status, 404);
    });

    console.log('\n[Produtos: inserir, consultar, alterar]');
    await passo('dados inválidos -> 400 com erro por campo', async () => {
      const r = await admin('POST', '/api/admin/produtos', { descricao: '', preco: -5, quantidade: 1.5 });
      assert.equal(r.status, 400);
      assert.ok(r.json.erros.descricao && r.json.erros.preco && r.json.erros.quantidade && r.json.erros.idCategoria);
    });
    await passo('categoria inexistente -> 400', async () => {
      const r = await admin('POST', '/api/admin/produtos', { descricao: 'X', preco: 1, quantidade: 1, idCategoria: 999999999 });
      assert.equal(r.status, 400);
      assert.ok(r.json.erros.idCategoria);
    });
    await passo('inserir -> 201 e existe NO BANCO (preço e estoque corretos)', async () => {
      const r = await admin('POST', '/api/admin/produtos', {
        descricao: 'Produto Teste ' + sufixo, preco: '59.90', quantidade: 5, idCategoria: idCat,
      });
      assert.equal(r.status, 201);
      idProd = r.json.id;
      assert.equal(r.json.categoria, nomeCat + ' (ed)');
      const [p] = await noBanco('SELECT descricao, preco, quantidade, id_categoria FROM produto WHERE id = ?', [idProd]);
      assert.equal(Number(p.preco), 59.9);
      assert.equal(p.quantidade, 5);
      assert.equal(p.id_categoria, idCat);
    });
    await passo('consultar lista e um produto', async () => {
      const lista = await admin('GET', '/api/admin/produtos');
      assert.ok(lista.json.some((p) => p.id === idProd));
      const um = await admin('GET', `/api/admin/produtos/${idProd}`);
      assert.equal(um.status, 200);
      assert.equal(um.json.preco, 59.9);
      assert.equal((await admin('GET', '/api/admin/produtos/999999999')).status, 404);
    });
    await passo('alterar -> 200 e o BANCO muda', async () => {
      const r = await admin('PUT', `/api/admin/produtos/${idProd}`, {
        descricao: 'Produto Teste Editado', preco: 79.5, quantidade: 8, idCategoria: idCat,
      });
      assert.equal(r.status, 200);
      const [p] = await noBanco('SELECT descricao, preco, quantidade FROM produto WHERE id = ?', [idProd]);
      assert.equal(p.descricao, 'Produto Teste Editado');
      assert.equal(Number(p.preco), 79.5);
      assert.equal(p.quantidade, 8);
      assert.equal((await admin('PUT', '/api/admin/produtos/999999999', { descricao: 'A', preco: 1, quantidade: 1, idCategoria: idCat })).status, 404);
    });

    console.log('\n[Página inicial: produtos em estoque]');
    await passo('GET /api/produtos é público e traz descrição e preço do banco', async () => {
      const r = await anonimo('GET', '/api/produtos');
      assert.equal(r.status, 200);
      const p = r.json.find((x) => x.id === idProd);
      assert.ok(p);
      assert.equal(p.descricao, 'Produto Teste Editado');
      assert.equal(p.preco, 79.5);
    });
    await passo('produto com estoque 0 não aparece na página inicial, mas aparece para o admin', async () => {
      const r = await admin('POST', '/api/admin/produtos', { descricao: 'Sem estoque ' + sufixo, preco: 10, quantidade: 0, idCategoria: idCat });
      assert.equal(r.status, 201);
      idProdSemEstoque = r.json.id;
      assert.equal((await anonimo('GET', '/api/produtos')).json.some((x) => x.id === idProdSemEstoque), false);
      assert.equal((await admin('GET', '/api/admin/produtos')).json.some((x) => x.id === idProdSemEstoque), true);
    });
    await passo('zerar o estoque pelo admin tira o produto da página inicial', async () => {
      assert.equal((await admin('PUT', `/api/admin/produtos/${idProd}`, { descricao: 'Produto Teste Editado', preco: 79.5, quantidade: 0, idCategoria: idCat })).status, 200);
      assert.equal((await anonimo('GET', '/api/produtos')).json.some((x) => x.id === idProd), false);
    });

    console.log('\n[Remoção]');
    await passo('excluir categoria que ainda tem produtos -> 409 e continua no banco', async () => {
      assert.equal((await admin('DELETE', `/api/admin/categorias/${idCat}`)).status, 409);
      assert.equal((await noBanco('SELECT 1 FROM categoria WHERE id = ?', [idCat])).length, 1);
    });
    await passo('excluir produto que já foi vendido -> 409', async () => {
      const [c] = await pool.query('SELECT id FROM cliente LIMIT 1');
      const idCli = c[0].id;
      const [v] = await pool.query('INSERT INTO venda (id_cliente) VALUES (?)', [idCli]);
      await pool.query('INSERT INTO venda_produto (id_venda, id_produto, preco, quantidade) VALUES (?, ?, 1, 1)', [v.insertId, idProdSemEstoque]);
      assert.equal((await admin('DELETE', `/api/admin/produtos/${idProdSemEstoque}`)).status, 409);
      await pool.query('DELETE FROM venda WHERE id = ?', [v.insertId]); // cascata apaga venda_produto
    });
    await passo('excluir produtos -> 200 e somem do BANCO; repetir -> 404', async () => {
      assert.equal((await admin('DELETE', `/api/admin/produtos/${idProd}`)).status, 200);
      assert.equal((await admin('DELETE', `/api/admin/produtos/${idProdSemEstoque}`)).status, 200);
      assert.equal((await noBanco('SELECT 1 FROM produto WHERE id IN (?, ?)', [idProd, idProdSemEstoque])).length, 0);
      assert.equal((await admin('DELETE', `/api/admin/produtos/${idProd}`)).status, 404);
    });
    await passo('excluir categoria vazia -> 200 e some do BANCO; repetir -> 404', async () => {
      assert.equal((await admin('DELETE', `/api/admin/categorias/${idCat}`)).status, 200);
      assert.equal((await noBanco('SELECT 1 FROM categoria WHERE id = ?', [idCat])).length, 0);
      assert.equal((await admin('DELETE', `/api/admin/categorias/${idCat}`)).status, 404);
    });

    console.log('\n[Admin: alterar dados pessoais]');
    await passo('dados inválidos -> 400 e nada muda; corpo vazio -> 400', async () => {
      const r = await admin('PUT', '/api/admin/me', { nome: 'A', email: 'ruim', endereco: 'x', senha: '123' });
      assert.equal(r.status, 400);
      assert.ok(r.json.erros.nome && r.json.erros.email && r.json.erros.endereco && r.json.erros.senha);
      assert.equal((await noBanco('SELECT nome FROM usuario WHERE id = ?', [idAdmin]))[0].nome, 'Admin Teste');
      assert.equal((await admin('PUT', '/api/admin/me', {})).status, 400);
    });
    await passo('altera nome, e-mail, telefone e endereço -> 200 e o BANCO muda; login e perfil não mudam', async () => {
      const r = await admin('PUT', '/api/admin/me', {
        nome: 'Admin Novo Nome', email: 'novo@loja.com', telefone: '(85) 98888-7777', endereco: 'Av. da Universidade, 100',
        login: 'outro_login', perfil: 'CLIENTE', id: 1,
      });
      assert.equal(r.status, 200);
      assert.equal(r.json.senha, undefined);
      const [u] = await noBanco('SELECT nome, email, telefone, endereco, login FROM usuario WHERE id = ?', [idAdmin]);
      assert.equal(u.nome, 'Admin Novo Nome');
      assert.equal(u.email, 'novo@loja.com');
      assert.equal(u.telefone, '(85) 98888-7777');
      assert.equal(u.endereco, 'Av. da Universidade, 100');
      assert.equal(u.login, loginAdmin);
      assert.equal((await noBanco('SELECT 1 FROM adm WHERE id = ?', [idAdmin])).length, 1);
      assert.equal((await admin('GET', '/api/auth/me')).json.nome, 'Admin Novo Nome');
    });
    await passo('senha em branco mantém a atual; troca de senha vale e fica em hash', async () => {
      const [antes] = await noBanco('SELECT senha FROM usuario WHERE id = ?', [idAdmin]);
      assert.equal((await admin('PUT', '/api/admin/me', { nome: 'Admin Novo Nome', senha: '' })).status, 200);
      assert.equal((await noBanco('SELECT senha FROM usuario WHERE id = ?', [idAdmin]))[0].senha, antes.senha);
      assert.equal((await admin('PUT', '/api/admin/me', { senha: 'novaSenha456' })).status, 200);
      const [depois] = await noBanco('SELECT senha FROM usuario WHERE id = ?', [idAdmin]);
      assert.notEqual(depois.senha, 'novaSenha456');
      assert.equal((await criarNavegador()('POST', '/api/auth/login', { login: loginAdmin, senha })).status, 401);
      assert.equal((await criarNavegador()('POST', '/api/auth/login', { login: loginAdmin, senha: 'novaSenha456' })).status, 200);
    });

    console.log('\n[Admin: excluir o próprio cadastro]');
    await passo('sem senha -> 400; senha errada -> 403; conta continua no banco', async () => {
      assert.equal((await admin2('DELETE', '/api/admin/me', {})).status, 400);
      assert.equal((await admin2('DELETE', '/api/admin/me', { senha: 'errada' })).status, 403);
      assert.equal((await noBanco('SELECT 1 FROM usuario WHERE id = ?', [idAdmin2])).length, 1);
      assert.equal((await admin2('GET', '/api/admin/me')).status, 200);
    });
    await passo('senha correta -> 200, some do BANCO (usuario e adm), sessão encerrada, não loga mais', async () => {
      assert.equal((await admin2('DELETE', '/api/admin/me', { senha })).status, 200);
      assert.equal((await noBanco('SELECT 1 FROM usuario WHERE id = ?', [idAdmin2])).length, 0);
      assert.equal((await noBanco('SELECT 1 FROM adm WHERE id = ?', [idAdmin2])).length, 0);
      assert.equal((await admin2('GET', '/api/admin/me')).status, 401);
      assert.equal((await criarNavegador()('POST', '/api/auth/login', { login: loginAdmin2, senha })).status, 401);
    });
  } finally {
    await pool.query('DELETE FROM produto WHERE descricao LIKE ?', [`%${sufixo}`]);
    await pool.query('DELETE FROM produto WHERE descricao = ? AND id_categoria IN (SELECT id FROM categoria WHERE nome LIKE ?)', ['Produto Teste Editado', `Cat Teste ${sufixo}%`]);
    await pool.query('DELETE FROM categoria WHERE nome LIKE ?', [`Cat Teste ${sufixo}%`]);
    await pool.query('DELETE FROM usuario WHERE login IN (?, ?, ?)', [loginAdmin, loginAdmin2, loginCliente]);
    servidor.close();
    await pool.end();
  }

  console.log(falhas === 0 ? '\nTudo funcionou!' : `\n${falhas} teste(s) falharam.`);
  process.exitCode = falhas === 0 ? 0 : 1;
}

main().catch((err) => {
  console.error('\nFalhou:', err);
  process.exitCode = 1;
});
