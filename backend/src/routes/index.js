const express = require('express');
const { exigirCliente, exigirAdmin } = require('../middleware/auth');
const auth = require('../controllers/authController');
const clientes = require('../controllers/clienteController');
const admin = require('../controllers/adminController');
const produtos = require('../controllers/produtoController');
const categorias = require('../controllers/categoriaController');
const compras = require('../controllers/compraController');
const relatorios = require('../controllers/relatorioController');

const router = express.Router();

// ----- Públicas (não precisam de sessão) -----
router.post('/clientes', clientes.cadastrar); // cadastro de novo cliente
router.post('/auth/login', auth.login);
router.post('/auth/logout', auth.logout);
router.get('/auth/me', auth.me);
router.get('/produtos', produtos.listarEmEstoque); // página inicial: produtos em estoque (do banco)

// ----- Área exclusiva do CLIENTE -----
router.get('/clientes/me', exigirCliente, clientes.meusDados);
router.put('/clientes/me', exigirCliente, clientes.atualizar); // alterar dados pessoais
router.delete('/clientes/me', exigirCliente, clientes.excluir); // excluir o próprio cadastro
router.post('/compras', exigirCliente, compras.finalizar); // efetivar a compra do carrinho
router.get('/compras/minhas', exigirCliente, compras.minhas); // compras efetivadas do cliente

// ----- Área exclusiva do ADMINISTRADOR -----
router.get('/admin/me', exigirAdmin, admin.meusDados);
router.put('/admin/me', exigirAdmin, admin.atualizar); // alterar dados pessoais
router.delete('/admin/me', exigirAdmin, admin.excluir); // excluir o próprio cadastro

// Cadastro de produtos (consulta, inserção, alteração e remoção)
router.get('/admin/produtos', exigirAdmin, produtos.listar);
router.get('/admin/produtos/:id', exigirAdmin, produtos.buscar);
router.post('/admin/produtos', exigirAdmin, produtos.criar);
router.put('/admin/produtos/:id', exigirAdmin, produtos.atualizar);
router.delete('/admin/produtos/:id', exigirAdmin, produtos.excluir);

// Cadastro de categorias (consulta, inserção, alteração e remoção)
router.get('/admin/categorias', exigirAdmin, categorias.listar);
router.get('/admin/categorias/:id', exigirAdmin, categorias.buscar);
router.post('/admin/categorias', exigirAdmin, categorias.criar);
router.put('/admin/categorias/:id', exigirAdmin, categorias.atualizar);
router.delete('/admin/categorias/:id', exigirAdmin, categorias.excluir);

// Compras de qualquer cliente (visualização e exclusão)
router.get('/admin/compras', exigirAdmin, compras.listarTodas);
router.delete('/admin/compras/:id', exigirAdmin, compras.excluir);

// Relatórios gerenciais
router.get('/admin/relatorios/compras-por-cliente', exigirAdmin, relatorios.comprasPorCliente);
router.get('/admin/relatorios/sem-estoque', exigirAdmin, relatorios.semEstoque);
router.get('/admin/relatorios/valor-por-dia', exigirAdmin, relatorios.valorPorDia);

module.exports = router;
