# E-commerce - Programação para Web I

Projeto final da disciplina. Stack: **React** (front-end), **Node.js + Express** (back-end) e **MySQL** (banco).

```
/                       Front-end (React + Tailwind)
  src/Telas             Telas (home, carrinho, minhas compras, login, cadastro, painel do admin, edição de usuário, modais)
  src/services/api.js   Chamadas à API (com o cookie de sessão)
  src/utils             Validação dos formulários no navegador
/backend                Back-end
  sql/schema.sql        Cria o banco e as 7 tabelas
  src/model             Camada Model: acesso ao banco (Membro 1)
  src/routes            Rotas da API
  src/controllers       Lógica de cada rota (cadastro, login, ...)
  src/middleware        Controle de acesso por sessão e perfil
  src/utils             Validação dos dados no servidor
  scripts/criar-admin.js  Cria um administrador direto no banco
  sql/seed.sql          Categorias e produtos de exemplo (opcional)
  teste-model.js, teste-auth.js, teste-admin.js, teste-compras.js  Testes automáticos
```

## Como rodar (3 passos, cada um num terminal)

**1. Banco de dados (uma vez)**
Abra `backend/sql/schema.sql` no MySQL Workbench e execute o script inteiro.
Opcional: execute também `backend/sql/seed.sql` para a página inicial já ter produtos de exemplo.
Para recomeçar do zero: `DROP DATABASE ecommerce;` e rode o script de novo.

**2. Back-end** (porta 3001)
```bash
cd backend
cp .env.example .env     # abra o .env e coloque a senha do seu MySQL e um SESSION_SECRET
npm install
npm run criar-admin -- admin admin123 "Administrador"   # cria um administrador (uma vez)
npm start
```
O `.env` é pessoal e **não vai para o GitHub**.

**3. Front-end** (porta 3000)
```bash
# na raiz do projeto
npm install
npm start
```

Abra http://localhost:3000. A página inicial lista os produtos em estoque (vindos do banco) e permite adicionar ao carrinho; o carrinho fica no navegador (localStorage) e a compra só é efetivada com cliente logado. Para cadastrar um cliente use "Não possui conta? Crie uma"; para testar o administrador entre com o usuário criado no passo 2: ao logar, o painel do administrador abre automaticamente.

## Testes do back-end

```bash
cd backend
npm run teste-model   # banco + classes do Model
npm run teste-auth    # cadastro, login, logout e acesso por perfil
npm run teste-admin   # produtos, categorias, dados do admin e página inicial
npm run teste-compras # compra pelo carrinho, minhas compras, compras do admin e relatórios
```
Os quatro devem terminar com `Tudo funcionou!`. Eles criam dados de teste e apagam no final.

## Rotas da API

| Rota | Quem acessa | O que faz |
|---|---|---|
| `POST /api/clientes` | público | Cadastra cliente. Corpo: `nome, login, email, senha, endereco` (opcionais: `telefone, formaPagamento`). `201` ok · `400` dados inválidos (com `erros` por campo) · `409` login já em uso |
| `POST /api/auth/login` | público | Corpo: `{ login, senha }`. Cria a sessão e devolve `{ id, nome, perfil }` (`CLIENTE` ou `ADMIN`). `401` se usuário ou senha estiverem errados |
| `POST /api/auth/logout` | qualquer um | Encerra a sessão |
| `GET /api/auth/me` | quem tem sessão | Diz quem está logado (`401` se ninguém) |
| `GET /api/clientes/me` | só CLIENTE | Dados do próprio cliente |
| `GET /api/produtos` | público | Página inicial: produtos com estoque > 0 (`id, descricao, preco, foto, quantidade, categoria`) |
| `POST /api/compras` | só CLIENTE | Efetiva a compra do carrinho. Corpo: `{ itens: [{ idProduto, quantidade }] }`. Preços vêm do banco; baixa o estoque numa transação. `201` com a compra · `400` carrinho inválido · `409` estoque insuficiente ou produto inexistente (nada é gravado) |
| `GET /api/compras/minhas` | só CLIENTE | Compras efetivadas do cliente logado, com itens e total |
| `GET /api/admin/me` | só ADMIN | Dados do próprio administrador |
| `PUT /api/admin/me` | só ADMIN | Altera os próprios dados. Corpo (só o que mudou): `nome, email, telefone, endereco, senha?`. O login não muda |
| `DELETE /api/admin/me` | só ADMIN | Exclui o próprio cadastro. Corpo: `{ senha }` (`403` se errada). Encerra a sessão |
| `GET /api/admin/produtos` · `GET /api/admin/produtos/:id` | só ADMIN | Consulta (inclui produtos sem estoque) |
| `POST /api/admin/produtos` | só ADMIN | Insere. Corpo: `descricao, preco, quantidade, idCategoria` (opcional `foto`). `400` com `erros` por campo |
| `PUT /api/admin/produtos/:id` | só ADMIN | Altera (envie todos os campos). `404` se não existe |
| `DELETE /api/admin/produtos/:id` | só ADMIN | Remove. `409` se o produto já foi vendido |
| `GET /api/admin/categorias` · `GET /api/admin/categorias/:id` | só ADMIN | Consulta |
| `POST /api/admin/categorias` · `PUT /api/admin/categorias/:id` | só ADMIN | Insere / altera. Corpo: `{ nome }`. `409` se o nome já existe |
| `DELETE /api/admin/categorias/:id` | só ADMIN | Remove. `409` se ainda houver produtos na categoria |
| `GET /api/admin/compras` | só ADMIN | Compras de qualquer cliente (com `cliente: { id, nome, email }`, itens e total) |
| `DELETE /api/admin/compras/:id` | só ADMIN | Exclui a compra de qualquer cliente (não devolve as unidades ao estoque) |
| `GET /api/admin/relatorios/compras-por-cliente` | só ADMIN | Por cliente (inclusive quem não comprou): `quantidadeCompras` e `total` |
| `GET /api/admin/relatorios/sem-estoque` | só ADMIN | Produtos com quantidade igual a zero |
| `GET /api/admin/relatorios/valor-por-dia?inicio=AAAA-MM-DD&fim=AAAA-MM-DD` | só ADMIN | Valor recebido por dia no período (inclusive): `{ totalGeral, dias: [{ dia, quantidadeCompras, total }] }`. `400` se as datas forem inválidas ou invertidas |

Sem sessão a resposta é **401**; perfil errado (cliente em rota de admin e vice-versa) é **403**.

## Como usar o Model (`backend/src/model`)

```js
const { Cliente, Usuario, Produto } = require('./model');
```

| Função | O que faz |
|---|---|
| `Cliente.criar({ nome, endereco, email, telefone, login, senhaHash, formaPagamento })` | Cadastra cliente (cria `usuario` + `cliente`). Devolve o id |
| `Usuario.buscarPorLogin(login)` | Busca para o login. Devolve o usuário com `senha` (hash) e `perfil` (`'ADMIN'` ou `'CLIENTE'`) |
| `Usuario.loginExiste(login)` | `true` se o login já está em uso |
| `Cliente.buscarPorId(id)` | Dados do cliente |
| `Cliente.atualizar(id, { nome, endereco, email, telefone, login, senhaHash, formaPagamento })` | Altera só os campos enviados |
| `Cliente.excluir(id)` | Exclui o cadastro (apaga também as compras dele) |
| `Produto.listarEmEstoque()` | Produtos com quantidade > 0 (página inicial) |

Todas as funções são `async`: use `await`. Também existem `Administrador`, `Categoria` e `Venda` (veja os arquivos em `src/model`).

## Regras importantes

- **Senha:** o banco guarda o **hash** (`bcryptjs`), nunca a senha digitada. Use `bcrypt.hash(senha, 10)` ao cadastrar e `bcrypt.compare(senha, usuario.senha)` ao logar.
- **Nunca envie o objeto de `Usuario.buscarPorLogin` inteiro ao front-end:** ele contém o hash da senha.
- **Perfil:** vem do banco (quem está em `adm` é administrador; quem está em `cliente` é cliente), nunca do que o navegador envia. O cadastro público sempre cria `CLIENTE`; administradores são inseridos direto no banco (`npm run criar-admin`).
- **Sessão:** `express-session` com cookie `httpOnly`, `sameSite=lax`, válida por 2 h, com id renovado a cada login. Fica na memória do servidor: ao reiniciar a API todos precisam logar de novo.
- **Mensagem de login** é a mesma para usuário inexistente e senha errada.
- **Login repetido:** `Cliente.criar` lança erro com `err.code === 'ER_DUP_ENTRY'` (a API responde 409).

## Criando novas rotas protegidas (ex.: editar e excluir o cadastro do cliente)

Em `backend/src/routes/index.js`, proteja a rota com `exigirCliente` (só cliente), `exigirAdmin` (só administrador) ou `exigirLogin` (qualquer um logado). O id do usuário vem **da sessão**, nunca do corpo ou da URL; assim um cliente não consegue mexer na conta de outro.

```js
const { exigirCliente, destruirSessao } = require('../middleware/auth');
const { Cliente } = require('../model');
const bcrypt = require('bcryptjs');

router.put('/clientes/me', exigirCliente, async (req, res) => {
  const { nome, endereco, email, telefone, senha, formaPagamento } = req.body;
  const dados = { nome, endereco, email, telefone, formaPagamento };
  if (senha) dados.senhaHash = await bcrypt.hash(senha, 10);
  await Cliente.atualizar(req.session.usuario.id, dados);
  res.json({ mensagem: 'Dados atualizados.' });
});

router.delete('/clientes/me', exigirCliente, async (req, res) => {
  await Cliente.excluir(req.session.usuario.id);
  await destruirSessao(req, res); // encerra a sessão depois de excluir a conta
  res.json({ mensagem: 'Cadastro excluído.' });
});
```
Valide os campos como em `backend/src/utils/validacao.js` antes de salvar.

## Modelo de dados

`usuario` (dados comuns) é especializado em `adm` e `cliente` (mesmo `id`).
`categoria` 1:N `produto`. `cliente` 1:N `venda`. `venda` N:N `produto` por meio de `venda_produto`
(que guarda o preço e a quantidade no momento da compra).
