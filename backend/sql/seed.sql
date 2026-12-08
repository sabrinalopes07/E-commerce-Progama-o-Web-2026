-- =====================================================
-- Dados de exemplo (OPCIONAL) para a página inicial não ficar vazia.
-- Mesmo catálogo das telas de demonstração (8 produtos em 5 categorias).
-- Rode depois do schema.sql, uma vez só:  USE ecommerce;  e execute este script.
-- (Se rodar de novo, as linhas serão repetidas; para recomeçar, apague os produtos/categorias.)
-- Administradores NÃO entram aqui: use  npm run criar-admin -- admin admin123 "Administrador"
-- =====================================================
USE ecommerce;

INSERT INTO categoria (nome) VALUES
  ('Eletrônicos'), ('Acessórios'), ('Vestuário'), ('Utilidades'), ('Esportes');

INSERT INTO produto (descricao, preco, quantidade, id_categoria) VALUES
  ('Headphone Bluetooth Premium Bass Max',        589.90, 42, (SELECT id FROM categoria WHERE nome = 'Eletrônicos')),
  ('Smartwatch Active V2 à Prova d''Água',        299.00,  3, (SELECT id FROM categoria WHERE nome = 'Acessórios')),
  ('Mochila Mochileiro Canvas Reforçada',         189.90, 18, (SELECT id FROM categoria WHERE nome = 'Acessórios')),
  ('Moletom Canguru Algodão Egípcio Minimalist',  159.90, 67, (SELECT id FROM categoria WHERE nome = 'Vestuário')),
  ('Teclado Mecânico Compacto Switch Brown',      420.00,  2, (SELECT id FROM categoria WHERE nome = 'Eletrônicos')),
  ('Garrafa Térmica Inteligente Inox 500ml',       89.90, 24, (SELECT id FROM categoria WHERE nome = 'Utilidades')),
  ('Óculos de Sol Classic Polarizado',            129.00, 11, (SELECT id FROM categoria WHERE nome = 'Acessórios')),
  ('Tênis Urban Soft Couro Sintético',            249.90, 36, (SELECT id FROM categoria WHERE nome = 'Vestuário'));
