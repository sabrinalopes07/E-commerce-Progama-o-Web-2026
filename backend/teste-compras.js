// Teste da 4ª entrega: compra pelo carrinho, "minhas compras", compras do admin e relatórios.
// Rode com: npm run teste-compras   (precisa do MySQL ligado e do .env configurado)
// Cria clientes, um admin, uma categoria e produtos de teste e apaga tudo no final.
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
  const loginCli1 = 'cli1_' + sufixo;
  const loginCli2 = 'cli2_' + sufixo;
  const noBanco = async (sql, params) => (await pool.query(sql, params))[0];

  const hash = await bcrypt.hash(senha, 10);
  const [u] = await pool.query(
    'INSERT INTO usuario (nome, endereco, email, login, senha) VALUES (?, ?, ?, ?, ?)',
    ['Admin Teste', 'Sede da loja', 'adm@teste.com', loginAdmin, hash]
  );
  await pool.query('INSERT INTO adm (id) VALUES (?)', [u.insertId]);

  const [cat] = await pool.query('INSERT INTO categoria (nome) VALUES (?)', ['Cat Compras ' + sufixo]);
  const idCat = cat.insertId;
  const novoProduto = async (nome, preco, quantidade) =>
    (await pool.query('INSERT INTO produto (descricao, preco, quantidade, id_categoria) VALUES (?, ?, ?, ?)', [
      `${nome} ${sufixo}`, preco, quantidade, idCat,
    ]))[0].insertId;
  const idP1 = await novoProduto('Produto A', 10.5, 5); // 5 em estoque
  const idP2 = await novoProduto('Produto B', 20, 1); // 1 em estoque

  const anonimo = criarNavegador();
  const admin = criarNavegador();
  const cli1 = criarNavegador();
  const cli2 = criarNavegador();
  let idCli1;
  let idCompra;
  const estoque = async (id) => (await noBanco('SELECT quantidade FROM produto WHERE id = ?', [id]))[0].quantidade;
  const totalVendas = async () => (await noBanco('SELECT COUNT(*) AS n FROM venda WHERE id_cliente = ?', [idCli1]))[0].n;

  try {
    const cadastrar = async (navegador, login, nome) => {
      const r = await navegador('POST', '/api/clientes', { nome, endereco: 'Rua das Flores, 100', email: `${login}@teste.com`, login, senha });
      assert.equal(r.status, 201);
      assert.equal((await navegador('POST', '/api/auth/login', { login, senha })).status, 200);
      return r.json.id;
    };
    idCli1 = await cadastrar(cli1, loginCli1, 'Cliente Um');
    await cadastrar(cli2, loginCli2, 'Cliente Dois');
    assert.equal((await admin('POST', '/api/auth/login', { login: loginAdmin, senha })).status, 200);

    console.log('\n[Controle de acesso]');
    await passo('sem sessão: comprar e ver compras -> 401', async () => {
      assert.equal((await anonimo('POST', '/api/compras', { itens: [{ idProduto: idP1, quantidade: 1 }] })).status, 401);
      assert.equal((await anonimo('GET', '/api/compras/minhas')).status, 401);
    });
    await passo('admin não compra nem tem "minhas compras" -> 403', async () => {
      assert.equal((await admin('POST', '/api/compras', { itens: [{ idProduto: idP1, quantidade: 1 }] })).status, 403);
      assert.equal((await admin('GET', '/api/compras/minhas')).status, 403);
    });
    await passo('sem sessão -> 401 e cliente -> 403 em compras do admin e relatórios', async () => {
      const rotas = [
        ['GET', '/api/admin/compras'], ['DELETE', '/api/admin/compras/1'],
        ['GET', '/api/admin/relatorios/compras-por-cliente'], ['GET', '/api/admin/relatorios/sem-estoque'],
        ['GET', '/api/admin/relatorios/valor-por-dia?inicio=2026-01-01&fim=2026-01-02'],
      ];
      for (const [m, c] of rotas) {
        assert.equal((await anonimo(m, c)).status, 401, `anônimo ${m} ${c}`);
        assert.equal((await cli1(m, c)).status, 403, `cliente ${m} ${c}`);
      }
    });

    console.log('\n[Efetivar compra]');
    await passo('carrinho vazio / quantidade inválida / produto inválido -> 400', async () => {
      assert.equal((await cli1('POST', '/api/compras', { itens: [] })).status, 400);
      assert.equal((await cli1('POST', '/api/compras', {})).status, 400);
      assert.equal((await cli1('POST', '/api/compras', { itens: [{ idProduto: idP1, quantidade: 0 }] })).status, 400);
      assert.equal((await cli1('POST', '/api/compras', { itens: [{ idProduto: idP1, quantidade: 1.5 }] })).status, 400);
      assert.equal((await cli1('POST', '/api/compras', { itens: [{ idProduto: 'x', quantidade: 1 }] })).status, 400);
    });
    await passo('estoque insuficiente -> 409 e NADA é gravado (nem estoque, nem venda)', async () => {
      const antes = await totalVendas();
      const r = await cli1('POST', '/api/compras', { itens: [{ idProduto: idP2, quantidade: 1 }, { idProduto: idP1, quantidade: 6 }] });
      assert.equal(r.status, 409);
      assert.match(r.json.erro, /Estoque insuficiente/);
      assert.equal(await totalVendas(), antes);
      assert.equal(await estoque(idP1), 5);
      assert.equal(await estoque(idP2), 1);
    });
    await passo('produto inexistente -> 409', async () => {
      assert.equal((await cli1('POST', '/api/compras', { itens: [{ idProduto: 999999999, quantidade: 1 }] })).status, 409);
    });
    await passo('compra válida -> 201; soma itens repetidos; ignora preço enviado; baixa o estoque', async () => {
      const r = await cli1('POST', '/api/compras', {
        itens: [{ idProduto: idP1, quantidade: 2 }, { idProduto: idP1, quantidade: 1 }, { idProduto: idP2, quantidade: 1, preco: 0.01 }],
      });
      assert.equal(r.status, 201);
      idCompra = r.json.id;
      assert.equal(r.json.total, 51.5); // 3 x 10,50 + 1 x 20,00 (preço vem do banco)
      assert.equal(r.json.itens.length, 2);
      assert.equal(await estoque(idP1), 2);
      assert.equal(await estoque(idP2), 0);
      const vp = await noBanco('SELECT preco, quantidade FROM venda_produto WHERE id_venda = ? AND id_produto = ?', [idCompra, idP1]);
      assert.equal(Number(vp[0].preco), 10.5);
      assert.equal(vp[0].quantidade, 3);
    });
    await passo('produto que zerou o estoque sai da página inicial', async () => {
      const r = await anonimo('GET', '/api/produtos');
      assert.equal(r.json.some((p) => p.id === idP2), false);
      assert.equal(r.json.some((p) => p.id === idP1), true);
    });
    await passo('comprar de novo mais do que sobrou -> 409', async () => {
      assert.equal((await cli1('POST', '/api/compras', { itens: [{ idProduto: idP1, quantidade: 3 }] })).status, 409);
    });

    console.log('\n[Cliente: minhas compras]');
    await passo('lista só as compras do próprio cliente, com itens e total', async () => {
      const r = await cli1('GET', '/api/compras/minhas');
      assert.equal(r.status, 200);
      assert.equal(r.json.length, 1);
      assert.equal(r.json[0].id, idCompra);
      assert.equal(r.json[0].total, 51.5);
      assert.equal(r.json[0].itens.length, 2);
      assert.ok(r.json[0].dataHora);
      assert.deepEqual((await cli2('GET', '/api/compras/minhas')).json, []);
    });

    console.log('\n[Admin: compras de qualquer cliente]');
    await passo('lista a compra com os dados do cliente', async () => {
      const r = await admin('GET', '/api/admin/compras');
      assert.equal(r.status, 200);
      const c = r.json.find((x) => x.id === idCompra);
      assert.ok(c);
      assert.equal(c.cliente.nome, 'Cliente Um');
      assert.equal(c.cliente.email, `${loginCli1}@teste.com`);
      assert.equal(c.itens.length, 2);
    });

    console.log('\n[Relatórios gerenciais]');
    await passo('compras por cliente: cliente 1 tem 1 compra de 51,50; cliente 2 aparece com zero', async () => {
      const r = await admin('GET', '/api/admin/relatorios/compras-por-cliente');
      assert.equal(r.status, 200);
      const c1 = r.json.find((x) => x.id === idCli1);
      assert.equal(c1.quantidadeCompras, 1);
      assert.equal(c1.total, 51.5);
      const c2 = r.json.find((x) => x.email === `${loginCli2}@teste.com`);
      assert.equal(c2.quantidadeCompras, 0);
      assert.equal(c2.total, 0);
    });
    await passo('produtos sem estoque: lista o Produto B (zerado) e não o Produto A', async () => {
      const r = await admin('GET', '/api/admin/relatorios/sem-estoque');
      assert.equal(r.status, 200);
      assert.equal(r.json.some((p) => p.id === idP2 && p.quantidade === 0), true);
      assert.equal(r.json.some((p) => p.id === idP1), false);
    });
    await passo('valor por dia: hoje aparece com pelo menos 51,50; período sem compras vem vazio', async () => {
      const hoje = (await noBanco("SELECT DATE_FORMAT(NOW(), '%Y-%m-%d') AS d"))[0].d;
      const r = await admin('GET', `/api/admin/relatorios/valor-por-dia?inicio=${hoje}&fim=${hoje}`);
      assert.equal(r.status, 200);
      assert.equal(r.json.dias.length, 1);
      assert.equal(r.json.dias[0].dia, hoje);
      assert.ok(r.json.dias[0].total >= 51.5);
      assert.equal(r.json.totalGeral, r.json.dias[0].total);
      const vazio = await admin('GET', '/api/admin/relatorios/valor-por-dia?inicio=2000-01-01&fim=2000-01-31');
      assert.deepEqual(vazio.json.dias, []);
      assert.equal(vazio.json.totalGeral, 0);
    });
    await passo('valor por dia: datas inválidas ou invertidas -> 400', async () => {
      const ruins = ['', 'inicio=2026-13-01&fim=2026-01-01', 'inicio=2026-02-31&fim=2026-03-01', 'inicio=2026-05-02&fim=2026-05-01', 'inicio=ontem&fim=hoje'];
      for (const q of ruins) assert.equal((await admin('GET', `/api/admin/relatorios/valor-por-dia?${q}`)).status, 400, q);
    });

    console.log('\n[Admin: excluir compra]');
    await passo('id inválido -> 400; inexistente -> 404', async () => {
      assert.equal((await admin('DELETE', '/api/admin/compras/abc')).status, 400);
      assert.equal((await admin('DELETE', '/api/admin/compras/999999999')).status, 404);
    });
    await passo('excluir -> 200; some do banco, do cliente e dos relatórios; repetir -> 404', async () => {
      assert.equal((await admin('DELETE', `/api/admin/compras/${idCompra}`)).status, 200);
      assert.equal((await noBanco('SELECT 1 FROM venda WHERE id = ?', [idCompra])).length, 0);
      assert.equal((await noBanco('SELECT 1 FROM venda_produto WHERE id_venda = ?', [idCompra])).length, 0);
      assert.deepEqual((await cli1('GET', '/api/compras/minhas')).json, []);
      assert.equal((await admin('GET', '/api/admin/compras')).json.some((c) => c.id === idCompra), false);
      assert.equal((await admin('DELETE', `/api/admin/compras/${idCompra}`)).status, 404);
    });
  } finally {
    // apagar o usuário apaga também suas vendas (ON DELETE CASCADE)
    await pool.query('DELETE FROM usuario WHERE login IN (?, ?, ?)', [loginAdmin, loginCli1, loginCli2]);
    await pool.query('DELETE FROM produto WHERE id_categoria = ?', [idCat]);
    await pool.query('DELETE FROM categoria WHERE id = ?', [idCat]);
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
