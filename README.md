# Lojume — Protótipo clicável · Versão Compacta

PWA para loja de roupas: vender no balcão e pelo WhatsApp, controlar estoque, caixa, clientes e etiquetas.

## Como abrir

- **Online:** https://emersonjcarvalho.github.io/lojume-prototipo-compacta/
- **Local:** abra `index.html` no navegador, ou sirva a pasta com um servidor estático (ex.: `npx serve .`).
- **Instalar como app:** Chrome (Android ou desktop) → menu ⋮ → **Instalar app**.
- **Offline:** funciona após a primeira visita (service worker).

## Perfis

- **Jéssica (Funcionária):** vende, repõe, registra troca, fecha o caixa.
- **Débora (Dona):** vê o "Hoje", notificações, turnos, equipe e loja.
- **Trocar de perfil:** avatar → **Trocar perfil**.
- **Painel Demo:** avatar → **Demo**, ou toque 3× na logo. Opções: Online/Offline, **Notificação de venda**, **Resetar dados**.

## Roteiro de demonstração (10 min)

**FL-01 · Venda no balcão** (esperado: total R$ 209,80 · troco R$ 10,20)
1. Início → **Vender**.
2. Busque `VM-AZ-M` (Vestido Midi Azul M, R$ 129,90) → **Adicionar**.
3. Busque "Blusa Tricô" → Off-white P (R$ 89,90) → **Adicionar**.
4. **Cobrar** → **Cliente** → WhatsApp (11) 95555-0199 → nome "Ana" → **Adicionar**. **Desconto** R$ 10.
5. **Dividir**: Pix R$ 120,00 → Dinheiro R$ 100,00 → **Recebi**. Confira o troco **R$ 10,20**.
6. **Pronto** → **Enviar recibo** ou **Imprimir**.
7. Dona: Início mostra **14 vendas · R$ 2.380,00**; **Caixa R$ 450,00**.

**FL-02 · Venda pelo WhatsApp:** Vender → Cobrar → Cliente (WhatsApp) → Pronto → **Enviar recibo** → **Enviar PDF** (simulado).

**FL-03 · "Tem no M verde?":** Início → busca "Vestido Linho" → grade Verde/M mostra 4 peças (VL-VD-M) → **Vender esta**.

**FL-04 · Troca de tamanho (#0137):** Vendas → #0137 Blusa Tricô Preto P → **Troca** → marque a peça → escolha G → **Concluir troca** (diferença R$ 0,00) → recibo "TROCA".

**FL-05 · Reposição:** Estoque → **Repor** (Dona) → **Começar entrada** → **Nova peça** → nome e preço → **Salvar** → quantidades → **Concluir entrada** → **Imprimir etiquetas (N)**.

**FL-06 · Fechamento de caixa** (base nova: Na gaveta R$ 360,20)
1. Caixa → **Fechar caixa**.
2. Contei: 350,20 → **Falta R$ 10,00**.
3. Escolha o motivo (chip) → **Fechar caixa**.
4. Comprovante: Cofre R$ 250,20 · Amanhã R$ 100,00.
5. Dona: Turnos → filtro **Com diferença**.

**FL-07 · Dona acompanha:** Início (Hoje) → sino (Notificações) → abra uma venda → Caixa → Turnos.

**FL-08 · Cliente:** Clientes → Ana Souza → **Chamar no WhatsApp** → **Enviar**.

## Códigos de teste

| Código | Peça |
|---|---|
| `VM-AZ-M` | Vestido Midi Azul M |
| `BT-PR-G` | Blusa Tricô Preto G |
| `VL-VD-M` | Vestido Linho Verde M |

**Desktop (≥ 900 px):** digite o código + Enter para adicionar · **F2** busca · **F8** cobrar · **Esc** fecha a janela.

## Rotas

| Rota | Tela |
|---|---|
| `#/` | Escolha de perfil |
| `#/inicio` | Início (Dona: "Hoje") |
| `#/notificacoes` | Notificações |
| `#/busca` | Busca |
| `#/vender` | Vender (PDV) |
| `#/vender/cobrar` | Cobrar |
| `#/vender/pronto/:id` | Venda registrada |
| `#/recibo/:id` | Recibo |
| `#/estoque` | Estoque |
| `#/estoque/novo` | Novo produto |
| `#/estoque/:slug` | Grade da peça |
| `#/entrada` | Entrada de mercadoria |
| `#/repor` | Repor (Dona) |
| `#/etiquetas` | Etiquetas |
| `#/etiquetas/previa` | Prévia de etiquetas |
| `#/vendas` | Vendas do dia |
| `#/vendas/:id` | Detalhe da venda |
| `#/vendas/:id/cancelar` | Cancelar venda |
| `#/vendas/:id/troca` | Troca a partir da venda |
| `#/troca` | Troca (escolher venda) |
| `#/caixa` | Caixa |
| `#/caixa/abrir` | Abrir caixa |
| `#/caixa/movimento` | Retirada / Colocar |
| `#/caixa/fechar` | Fechar caixa |
| `#/caixa/comprovante/:id` | Comprovante do caixa |
| `#/caixa/turnos` | Turnos (Dona) |
| `#/clientes` | Clientes |
| `#/clientes/:id` | Perfil da cliente |
| `#/impressora` | Impressora |
| `#/equipe` | Equipe (Dona) |
| `#/loja` | Loja (Dona) |

## Princípios de design

- **Uma ação principal por tela**, fixada na parte inferior (zona do polegar).
- **Divulgação progressiva, máximo 2 níveis:** resumo primeiro, detalhes em folha inferior ou página.
- **Resumos escaneáveis:** até ~5 itens visíveis; linhas como `ícone · rótulo · valor · chevron`.
- **Menos texto, pistas visuais:** rótulos ≤ 3 palavras, ícones, cores de status, números.
- **Desfazer em vez de confirmar:** ação reversível acontece na hora com "Desfazer" (6 s). Confirmação só para o irreversível.
- **Clientes como cidadãs de primeira classe:** aba própria, cadastro por telefone, WhatsApp com um toque.

## Limitações do protótipo

- Dados simulados, guardados no `localStorage` do navegador.
- Câmera, impressão, WhatsApp e PDF são simulados.
- Compatibilidade com iPhone fora do escopo deste MVP.
- Imagens de produto são ilustrações.
- Estrutura técnica e regras de negócio: ver `docs/COMPACT-SPEC.md` e `docs/ARCH.md`.
