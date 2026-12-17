# Sistema de Design e UX (`DESIGN_SYSTEM.md`)

Diretrizes visuais para manter consistência entre o **Cardápio Digital PWA** (inspirado no iFood), o **KDS da Cozinha** e o **Painel Administrativo**.

---

## 1. Tokens de Cor e Semântica

- **Cor Primária da Marca (Tenant):** Configurável por restaurante em `restaurants.primary_color` (padrão `#E11D48` — Rose 600), aplicada via CSS variable `--brand-primary`.
- **Superfícies:**
  - PWA Cliente: Fundo claro `#F8FAFC`, cards `#FFFFFF` com borda sutil `#E2E8F0`.
  - KDS Cozinha: Suporte a modo alto contraste / dark slate (`#0F172A`) para reduzir fadiga visual em cozinhas iluminadas.

### Cores Semânticas de Status (Pedidos & WhatsApp)
| Status / Estado | Cor Semântica | Uso |
| :--- | :--- | :--- |
| `PENDING` / `HUMAN_WAITING` | Amber `#D97706` (Fundo `#FEF3C7`) | Novo pedido ou cliente aguardando atendente |
| `CONFIRMED` / `PREPARING` | Blue `#2563EB` (Fundo `#DBEAFE`) | Pedido aceito e em preparo na cozinha |
| `READY` / `PAID` | Emerald `#059669` (Fundo `#D1FAE5`) | Pronto para retirada/entrega ou pago |
| `OUT_FOR_DELIVERY` | Violet `#7C3AED` (Fundo `#EDE9FE`) | Em rota com entregador |
| `SLA_OVERDUE` / `CANCELLED` | Red `#DC2626` (Fundo `#FEE2E2`) | Pedido atrasado (> `estimated_minutes`) ou cancelado |

---

## 2. Diretrizes do Cardápio Digital PWA (`/r/:slug`)

- **Mobile-First Estrito:** Layout otimizado para `360px`–`430px` (centralizado em container `max-w-md` no desktop).
- **Hierarquia de Tela:**
  1. **Header da Loja:** Banner 16:9, logo circular sobreposta, badge *Aberto agora* / *Fechado*, tempo médio e pedido mínimo.
  2. **Busca + Carrossel Sticky:** Barra de busca instantânea + abas horizontais de categorias com *ScrollSpy* automático.
  3. **Card de Produto:** Imagem quadrada (`88x88px`, WebP), título em `font-semibold`, descrição truncada em 2 linhas (`line-clamp-2`), preço formatado em `BRL` e botão `[+]` com área de toque mínima de `44x44px`.
  4. **Modal / Drawer de Customização:**
     - Badges claros de `Obrigatório` vs. `Opcional` em cada `OptionGroup`.
     - Barra fixa inferior com quantidade `[-] 1 [+]` e botão `Adicionar • R$ XX,XX` (desabilitado até cumprir todos os `min_quantity`).
  5. **Bottom Bar da Sacola:** Barra flutuante fixa no rodapé (`Ver Sacola • N itens • R$ XX,XX`), sempre acessível acima do safe-area do iOS/Android.

---

## 3. Diretrizes do KDS (Kitchen Display System)

- **Legibilidade à Distância (2 metros):**
  - Código do pedido (`#1042`) e modalidade (`DELIVERY`, `MESA 04`, `RETIRADA`) em `text-xl font-bold`.
  - Observações do cliente (`SEM CEBOLA`, `PONTO MAL PASSADO`) em bloco destacado com fundo amarelo `#FEF08A` e texto escuro.
- **Cronômetro e SLA:** Cada card exibe tempo decorrido desde `confirmed_at`. Ao ultrapassar `estimated_minutes`, a borda do card pulsa em vermelho (`#DC2626`).
- **Alerta Sonoro:** Reproduz chime curto ao entrar pedido `PENDING` ou conversa `HUMAN_WAITING`. Deve exibir banner "Ativar áudio dos alertas" no primeiro acesso caso o navegador bloqueie autoplay.
