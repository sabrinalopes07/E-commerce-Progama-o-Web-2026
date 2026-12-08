const KEYS = {
  PRODUTOS: "ecommerce_pw_produtos_v1",
  CATEGORIAS: "ecommerce_pw_categorias_v1",
  USUARIOS: "ecommerce_pw_usuarios_v1",
  ADMIN: "ecommerce_pw_admin_v1",
};

const SEED_CATEGORIAS = [
  { id: 1, nome: "Eletrônicos" },
  { id: 2, nome: "Acessórios" },
  { id: 3, nome: "Vestuário" },
  { id: 4, nome: "Utilidades" },
  { id: 5, nome: "Esportes" },
];

const SEED_PRODUTOS = [
  {
    id: 1,
    descricao: "Headphone Bluetooth Premium Bass Max",
    preco: 589.9,
    estoque: 42,
    categoriaId: 1,
    imagem: "",
    avaliacoes: 127,
    nota: 4.8,
  },
  {
    id: 2,
    descricao: "Smartwatch Active V2 à Prova d'Água",
    preco: 299.0,
    estoque: 3,
    categoriaId: 2,
    imagem: "",
    avaliacoes: 84,
    nota: 4.6,
  },
  {
    id: 3,
    descricao: "Mochila Mochileiro Canvas Reforçada",
    preco: 189.9,
    estoque: 18,
    categoriaId: 2,
    imagem: "",
    avaliacoes: 56,
    nota: 4.5,
  },
  {
    id: 4,
    descricao: "Moletom Canguru Algodão Egípcio Minimalist",
    preco: 159.9,
    estoque: 67,
    categoriaId: 3,
    imagem: "",
    avaliacoes: 219,
    nota: 4.9,
  },
  {
    id: 5,
    descricao: "Teclado Mecânico Compacto Switch Brown",
    preco: 420.0,
    estoque: 2,
    categoriaId: 1,
    imagem: "",
    avaliacoes: 31,
    nota: 4.7,
  },
  {
    id: 6,
    descricao: "Garrafa Térmica Inteligente Inox 500ml",
    preco: 89.9,
    estoque: 24,
    categoriaId: 4,
    imagem: "",
    avaliacoes: 94,
    nota: 4.4,
  },
  {
    id: 7,
    descricao: "Óculos de Sol Classic Polarizado",
    preco: 129.0,
    estoque: 11,
    categoriaId: 2,
    imagem: "",
    avaliacoes: 46,
    nota: 4.5,
  },
  {
    id: 8,
    descricao: "Tênis Urban Soft Couro Sintético",
    preco: 249.9,
    estoque: 36,
    categoriaId: 3,
    imagem: "",
    avaliacoes: 63,
    nota: 4.7,
  },
];

const SEED_USUARIOS = [
  {
    id: 1,
    nome: "Tiago",
    email: "Tiago@gmail.com",
    telefone: "(85) 99999-0001",
    endereco: "Fortaleza - CE",
  },
  {
    id: 2,
    nome: "Sabrina",
    email: "Sabrina@gmail.com",
    telefone: "(85) 99999-0002",
    endereco: "Fortaleza - CE",
  },
  {
    id: 3,
    nome: "David",
    email: "David@gmail.com",
    telefone: "(85) 99999-0003",
    endereco: "Fortaleza - CE",
  },
  {
    id: 4,
    nome: "Ingryd",
    email: "Ingryd@gmail.com",
    telefone: "(85) 99999-0004",
    endereco: "Fortaleza - CE",
  },
  {
    id: 5,
    nome: "Leleo",
    email: "Leleo@gmail.com",
    telefone: "(85) 99999-0005",
    endereco: "Fortaleza - CE",
  },
];

const SEED_ADMIN = {
  id: 99,
  nome: "Admin User",
  email: "email.usuario@gmail.com",
  telefone: "(85) 98888-7777",
  endereco: "Av. da Universidade, Fortaleza - CE",
  foto: "",
};

function initSeed() {
  if (!localStorage.getItem(KEYS.CATEGORIAS)) {
    localStorage.setItem(KEYS.CATEGORIAS, JSON.stringify(SEED_CATEGORIAS));
  }
  if (!localStorage.getItem(KEYS.PRODUTOS)) {
    localStorage.setItem(KEYS.PRODUTOS, JSON.stringify(SEED_PRODUTOS));
  }
  if (!localStorage.getItem(KEYS.USUARIOS)) {
    localStorage.setItem(KEYS.USUARIOS, JSON.stringify(SEED_USUARIOS));
  }
  if (!localStorage.getItem(KEYS.ADMIN)) {
    localStorage.setItem(KEYS.ADMIN, JSON.stringify(SEED_ADMIN));
  }
}

initSeed();

const ler = (k) => JSON.parse(localStorage.getItem(k) || "[]");
const salvar = (k, v) => localStorage.setItem(k, JSON.stringify(v));

// --- NORMALIZADOR PARA OS CARDS DA HOME (compatível com backend futuro) ---
export function normalizarProduto(item, categorias = []) {
  const categoriaEncontrada = categorias.find(
    (c) => Number(c.id) === Number(item.categoriaId ?? item.categoria_id),
  );

  return {
    id: item.id,
    descricao: item.descricao ?? item.nome ?? "Produto sem descrição",
    preco: Number(item.preco ?? 0),
    estoque: Number(item.estoque ?? item.quantidade ?? 0),
    categoriaNome: (
      item.categoriaNome ??
      item.categoria ??
      categoriaEncontrada?.nome ??
      "GERAL"
    ).toUpperCase(),
    imagem: item.imagem ?? item.imagemUrl ?? item.imagem_url ?? item.foto ?? "",
    avaliacoes: Number(item.avaliacoes ?? 48),
    nota: Number(item.nota ?? 4.5),
  };
}

// --- PRODUTOS ---
export const listarProdutos = async () => ler(KEYS.PRODUTOS);

export const criarProduto = async (dados) => {
  const lista = ler(KEYS.PRODUTOS);
  const novo = {
    id: lista.length ? Math.max(...lista.map((i) => i.id)) + 1 : 1,
    descricao: dados.descricao,
    preco: Number(dados.preco),
    estoque: Number(dados.estoque),
    categoriaId: Number(dados.categoriaId),
    imagem: dados.imagem || "",
    avaliacoes: Number(dados.avaliacoes ?? 0),
    nota: Number(dados.nota ?? 5),
  };
  salvar(KEYS.PRODUTOS, [...lista, novo]);
  return novo;
};

export const atualizarProduto = async (id, dados) => {
  const lista = ler(KEYS.PRODUTOS);
  const atualizada = lista.map((item) =>
    item.id === id
      ? {
          ...item,
          descricao: dados.descricao,
          preco: Number(dados.preco),
          estoque: Number(dados.estoque),
          categoriaId: Number(dados.categoriaId),
          imagem: dados.imagem !== undefined ? dados.imagem : item.imagem,
        }
      : item,
  );
  salvar(KEYS.PRODUTOS, atualizada);
};

export const removerProduto = async (id) => {
  salvar(
    KEYS.PRODUTOS,
    ler(KEYS.PRODUTOS).filter((i) => i.id !== id),
  );
};

// --- CATEGORIAS ---
export const listarCategorias = async () => ler(KEYS.CATEGORIAS);

export const criarCategoria = async (nome) => {
  const lista = ler(KEYS.CATEGORIAS);
  const nova = {
    id: lista.length ? Math.max(...lista.map((i) => i.id)) + 1 : 1,
    nome,
  };
  salvar(KEYS.CATEGORIAS, [...lista, nova]);
  return nova;
};

export const atualizarCategoria = async (id, nome) => {
  const lista = ler(KEYS.CATEGORIAS);
  salvar(
    KEYS.CATEGORIAS,
    lista.map((c) => (c.id === id ? { ...c, nome } : c)),
  );
};

export const removerCategoria = async (id) => {
  salvar(
    KEYS.CATEGORIAS,
    ler(KEYS.CATEGORIAS).filter((c) => c.id !== id),
  );
};

// --- USUÁRIOS ---
export const listarUsuarios = async () => ler(KEYS.USUARIOS);

export const criarUsuario = async (dados) => {
  const lista = ler(KEYS.USUARIOS);
  const novo = {
    id: lista.length ? Math.max(...lista.map((i) => i.id)) + 1 : 1,
    nome: dados.nome,
    email: dados.email,
    telefone: dados.telefone || "",
    endereco: dados.endereco || "",
  };
  salvar(KEYS.USUARIOS, [...lista, novo]);
  return novo;
};

export const atualizarUsuarioLista = async (id, dados) => {
  const lista = ler(KEYS.USUARIOS);
  salvar(
    KEYS.USUARIOS,
    lista.map((u) => (u.id === id ? { ...u, ...dados } : u)),
  );
};

export const removerUsuarioLista = async (id) => {
  salvar(
    KEYS.USUARIOS,
    ler(KEYS.USUARIOS).filter((u) => u.id !== id),
  );
};

// --- ADMIN LOGADO (Dados pessoais e exclusão de cadastro) ---
export const obterAdmin = async () => {
  const raw = localStorage.getItem(KEYS.ADMIN);
  return raw ? JSON.parse(raw) : null;
};

export const atualizarAdmin = async (dados) => {
  const atual = (await obterAdmin()) || SEED_ADMIN;
  const atualizado = { ...atual, ...dados };
  localStorage.setItem(KEYS.ADMIN, JSON.stringify(atualizado));
  return atualizado;
};

export const excluirCadastroAdmin = async () => {
  localStorage.removeItem(KEYS.ADMIN);
};

// --- RESET PARA DEMO ---
export const resetarBancoDemo = () => {
  localStorage.setItem(KEYS.CATEGORIAS, JSON.stringify(SEED_CATEGORIAS));
  localStorage.setItem(KEYS.PRODUTOS, JSON.stringify(SEED_PRODUTOS));
  localStorage.setItem(KEYS.USUARIOS, JSON.stringify(SEED_USUARIOS));
  localStorage.setItem(KEYS.ADMIN, JSON.stringify(SEED_ADMIN));
};

export const listarCarrinho = () => {
  return JSON.parse(localStorage.getItem("ecommerce_pw_carrinho_v1") || "[]");
};

export const salvarCarrinho = (itens) => {
  localStorage.setItem("ecommerce_pw_carrinho_v1", JSON.stringify(itens));
  return itens;
};

export const adicionarAoCarrinho = (produto) => {
  const atual = listarCarrinho();
  const existente = atual.find((item) => item.id === produto.id);

  let atualizado;
  if (existente) {
    const limite = Number(produto.estoque || 99);
    const novaQtd = Math.min(existente.quantidade + 1, limite);
    atualizado = atual.map((item) =>
      item.id === produto.id ? { ...item, quantidade: novaQtd } : item,
    );
  } else {
    atualizado = [
      ...atual,
      {
        id: produto.id,
        nome: produto.descricao ?? produto.nome ?? "Produto",
        subtitulo:
          produto.subtitulo ??
          "Produto selecionado com garantia de qualidade e envio rápido.",
        preco: Number(produto.preco ?? 0),
        estoque: Number(produto.estoque ?? 1),
        imagem: produto.imagem ?? "",
        quantidade: 1,
      },
    ];
  }

  return salvarCarrinho(atualizado);
};
