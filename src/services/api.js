// Comunicação com o back-end (Node/Express, porta 3001).
// O back-end libera o React (localhost:3000) via CORS com credenciais, e o cookie de sessão
// viaja porque usamos `credentials: "include"` nas requisições.
// Para apontar para outro servidor, crie um arquivo .env na raiz do React com:
//   REACT_APP_API_URL=http://endereco-do-servidor:porta
const BASE = process.env.REACT_APP_API_URL || "http://localhost:3001";

export class ApiError extends Error {
  constructor(mensagem, status, erros = {}) {
    super(mensagem);
    this.status = status;
    this.erros = erros; // erros por campo, ex.: { login: "Este usuário já está em uso." }
  }
}

async function requisicao(metodo, caminho, corpo) {
  let resposta;
  try {
    resposta = await fetch(`${BASE}/api${caminho}`, {
      method: metodo,
      credentials: "include", // envia/recebe o cookie de sessão
      headers: corpo ? { "Content-Type": "application/json" } : undefined,
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
  } catch {
    throw new ApiError("Não foi possível conectar ao servidor. Tente novamente.", 0);
  }

  let dados = null;
  try {
    dados = await resposta.json();
  } catch {
    /* resposta sem corpo */
  }

  if (!resposta.ok) {
    throw new ApiError((dados && dados.erro) || "Erro inesperado. Tente novamente.", resposta.status, (dados && dados.erros) || {});
  }
  return dados;
}

// A API usa `quantidade` e `idCategoria`; o painel do administrador usa `estoque` e `categoriaId`.
const produtoDoServidor = (p) => ({
  id: p.id,
  descricao: p.descricao,
  preco: p.preco,
  estoque: p.quantidade,
  categoriaId: p.idCategoria,
  categoria: p.categoria,
  foto: p.foto,
});

const produtoParaServidor = (d) => ({
  descricao: String(d.descricao || "").trim(),
  preco: d.preco === "" ? null : Number(d.preco),
  quantidade: d.estoque === "" ? null : Number(d.estoque),
  idCategoria: Number(d.categoriaId),
});

export const api = {
  cadastrarCliente: (dados) => requisicao("POST", "/clientes", dados),
  login: (login, senha) => requisicao("POST", "/auth/login", { login, senha }),
  logout: () => requisicao("POST", "/auth/logout"),
  usuarioLogado: () => requisicao("GET", "/auth/me"), // 401 se não houver sessão
  meusDadosCliente: () => requisicao("GET", "/clientes/me"),
  // Altera os dados pessoais. Envie só o que mudou: { nome, email, endereco, senha? }
  atualizarMeusDados: (dados) => requisicao("PUT", "/clientes/me", dados),
  // Exclui o cadastro (e as compras) do cliente logado. Exige a senha para confirmar.
  excluirMinhaConta: (senha) => requisicao("DELETE", "/clientes/me", { senha }),

  // ----- Página inicial (pública): produtos em estoque, vindos do banco -----
  // Cada item: { id, descricao, preco, foto, quantidade, categoria }
  listarProdutosEmEstoque: () => requisicao("GET", "/produtos"),

  // ----- Área do ADMINISTRADOR (exige login de admin; 401 sem sessão, 403 se for cliente) -----
  // Produtos
  listarProdutos: async () => (await requisicao("GET", "/admin/produtos")).map(produtoDoServidor),
  criarProduto: async (dados) => produtoDoServidor(await requisicao("POST", "/admin/produtos", produtoParaServidor(dados))),
  atualizarProduto: async (id, dados) =>
    produtoDoServidor(await requisicao("PUT", `/admin/produtos/${id}`, produtoParaServidor(dados))),
  removerProduto: (id) => requisicao("DELETE", `/admin/produtos/${id}`),
  // Categorias
  listarCategorias: () => requisicao("GET", "/admin/categorias"),
  criarCategoria: (nome) => requisicao("POST", "/admin/categorias", { nome }),
  atualizarCategoria: (id, nome) => requisicao("PUT", `/admin/categorias/${id}`, { nome }),
  removerCategoria: (id) => requisicao("DELETE", `/admin/categorias/${id}`),
  // Dados pessoais do próprio administrador
  meusDadosAdmin: () => requisicao("GET", "/admin/me"),
  // Envie só o que mudou: { nome, email, telefone, endereco, senha? } (senha vazia = manter)
  atualizarMeusDadosAdmin: (dados) => requisicao("PUT", "/admin/me", dados),
  // Exclui o cadastro do administrador logado. Exige a senha para confirmar.
  excluirMinhaContaAdmin: (senha) => requisicao("DELETE", "/admin/me", { senha }),

  // ----- Compras do CLIENTE (exige login de cliente) -----
  // itens: [{ idProduto, quantidade }]. O servidor confere o estoque e usa os preços do banco.
  // Devolve a compra: { id, dataHora, total, itens: [{ idProduto, descricao, preco, quantidade, subtotal }] }
  finalizarCompra: (itens) => requisicao("POST", "/compras", { itens }),
  minhasCompras: () => requisicao("GET", "/compras/minhas"),

  // ----- Compras de qualquer cliente (só ADMIN) -----
  // Cada compra traz também: cliente: { id, nome, email }
  listarCompras: () => requisicao("GET", "/admin/compras"),
  excluirCompra: (id) => requisicao("DELETE", `/admin/compras/${id}`),

  // ----- Relatórios gerenciais (só ADMIN) -----
  relatorioComprasPorCliente: () => requisicao("GET", "/admin/relatorios/compras-por-cliente"),
  relatorioSemEstoque: () => requisicao("GET", "/admin/relatorios/sem-estoque"),
  // inicio e fim no formato AAAA-MM-DD (o mesmo do <input type="date">)
  relatorioValorPorDia: (inicio, fim) =>
    requisicao("GET", `/admin/relatorios/valor-por-dia?inicio=${encodeURIComponent(inicio)}&fim=${encodeURIComponent(fim)}`),
};
