const pool = require('./db');

class Venda {
  // itens: [{ idProduto, quantidade }]
  // Valida estoque, grava venda + itens e baixa o estoque, tudo em uma transação.
  static async criar(idCliente, itens) {
    if (!itens || itens.length === 0) throw new Error('Carrinho vazio');
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [v] = await conn.query('INSERT INTO venda (id_cliente) VALUES (?)', [idCliente]);
      const idVenda = v.insertId;

      for (const { idProduto, quantidade } of itens) {
        // FOR UPDATE trava a linha para evitar duas compras simultâneas do último item
        const [rows] = await conn.query(
          'SELECT descricao, preco, quantidade FROM produto WHERE id = ? FOR UPDATE', [idProduto]
        );
        const produto = rows[0];
        // Erros com `codigo` para o controller devolver a mensagem certa ao navegador
        if (!produto) {
          throw Object.assign(new Error(`Produto ${idProduto} não existe`), { codigo: 'PRODUTO_INEXISTENTE', idProduto });
        }
        if (produto.quantidade < quantidade) {
          throw Object.assign(
            new Error(`Estoque insuficiente para "${produto.descricao}" (disponível: ${produto.quantidade}).`),
            { codigo: 'ESTOQUE_INSUFICIENTE', idProduto, disponivel: produto.quantidade }
          );
        }
        await conn.query(
          'INSERT INTO venda_produto (id_venda, id_produto, preco, quantidade) VALUES (?, ?, ?, ?)',
          [idVenda, idProduto, produto.preco, quantidade]
        );
        await conn.query('UPDATE produto SET quantidade = quantidade - ? WHERE id = ?', [quantidade, idProduto]);
      }
      await conn.commit();
      return idVenda;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  static async listarPorCliente(idCliente) {
    const [rows] = await pool.query(
      `SELECT v.id, v.data_hora, SUM(vp.preco * vp.quantidade) AS total
         FROM venda v JOIN venda_produto vp ON vp.id_venda = v.id
        WHERE v.id_cliente = ?
        GROUP BY v.id, v.data_hora
        ORDER BY v.data_hora DESC`,
      [idCliente]
    );
    return rows;
  }

  // ---- Consultas com itens (usadas pelas telas "Minhas compras" e "Compras" do admin) ----

  // Junta, em cada venda, a lista de itens (uma única consulta para todas as vendas)
  static async _comItens(vendas) {
    if (vendas.length === 0) return [];
    const [itens] = await pool.query(
      `SELECT vp.id_venda, vp.id_produto, p.descricao, vp.preco, vp.quantidade
         FROM venda_produto vp JOIN produto p ON p.id = vp.id_produto
        WHERE vp.id_venda IN (?)
        ORDER BY p.descricao`,
      [vendas.map((v) => v.id)]
    );
    return vendas.map((v) => ({
      ...v,
      itens: itens
        .filter((i) => i.id_venda === v.id)
        .map((i) => ({
          idProduto: i.id_produto,
          descricao: i.descricao,
          preco: i.preco,
          quantidade: i.quantidade,
          subtotal: Math.round(i.preco * i.quantidade * 100) / 100,
        })),
    }));
  }

  static async buscarPorId(id) {
    const [rows] = await pool.query(
      `SELECT v.id, v.data_hora AS dataHora, v.id_cliente AS idCliente,
              u.nome AS clienteNome, u.email AS clienteEmail,
              SUM(vp.preco * vp.quantidade) AS total
         FROM venda v
         JOIN usuario u ON u.id = v.id_cliente
         JOIN venda_produto vp ON vp.id_venda = v.id
        WHERE v.id = ?
        GROUP BY v.id, v.data_hora, v.id_cliente, u.nome, u.email`,
      [id]
    );
    return (await Venda._comItens(rows))[0] || null;
  }

  // Compras de UM cliente (mais recentes primeiro)
  static async listarPorClienteComItens(idCliente) {
    const [rows] = await pool.query(
      `SELECT v.id, v.data_hora AS dataHora, SUM(vp.preco * vp.quantidade) AS total
         FROM venda v JOIN venda_produto vp ON vp.id_venda = v.id
        WHERE v.id_cliente = ?
        GROUP BY v.id, v.data_hora
        ORDER BY v.data_hora DESC, v.id DESC`,
      [idCliente]
    );
    return Venda._comItens(rows);
  }

  // Compras de TODOS os clientes (área do administrador)
  static async listarTodas() {
    const [rows] = await pool.query(
      `SELECT v.id, v.data_hora AS dataHora, v.id_cliente AS idCliente,
              u.nome AS clienteNome, u.email AS clienteEmail,
              SUM(vp.preco * vp.quantidade) AS total
         FROM venda v
         JOIN usuario u ON u.id = v.id_cliente
         JOIN venda_produto vp ON vp.id_venda = v.id
        GROUP BY v.id, v.data_hora, v.id_cliente, u.nome, u.email
        ORDER BY v.data_hora DESC, v.id DESC`
    );
    return Venda._comItens(rows);
  }

  // ---- Relatórios gerenciais ----

  // Um registro por cliente (inclusive quem nunca comprou): quantidade de compras e total gasto
  static async relatorioComprasPorCliente() {
    const [rows] = await pool.query(
      `SELECT u.id, u.nome, u.email,
              COUNT(DISTINCT v.id) AS quantidadeCompras,
              COALESCE(SUM(vp.preco * vp.quantidade), 0) AS total
         FROM cliente c
         JOIN usuario u ON u.id = c.id
         LEFT JOIN venda v ON v.id_cliente = c.id
         LEFT JOIN venda_produto vp ON vp.id_venda = v.id
        GROUP BY u.id, u.nome, u.email
        ORDER BY total DESC, u.nome`
    );
    return rows;
  }

  // Valor recebido por dia, entre duas datas (inclusive). `inicio` e `fim` no formato AAAA-MM-DD.
  static async relatorioValorPorDia(inicio, fim) {
    const [rows] = await pool.query(
      `SELECT DATE_FORMAT(v.data_hora, '%Y-%m-%d') AS dia,
              COUNT(DISTINCT v.id) AS quantidadeCompras,
              SUM(vp.preco * vp.quantidade) AS total
         FROM venda v JOIN venda_produto vp ON vp.id_venda = v.id
        WHERE v.data_hora >= ? AND v.data_hora < DATE_ADD(?, INTERVAL 1 DAY)
        GROUP BY dia
        ORDER BY dia`,
      [inicio, fim]
    );
    return rows;
  }

  static async itens(idVenda) {
    const [rows] = await pool.query(
      `SELECT vp.id_produto, p.descricao, vp.preco, vp.quantidade
         FROM venda_produto vp JOIN produto p ON p.id = vp.id_produto
        WHERE vp.id_venda = ?`,
      [idVenda]
    );
    return rows;
  }

  static async excluir(id) {
    const [res] = await pool.query('DELETE FROM venda WHERE id = ?', [id]);
    return res.affectedRows > 0;
  }
}

module.exports = Venda;
