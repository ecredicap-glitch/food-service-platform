# Módulo 1: Catálogo Complexo, Precificação Dinâmica e Customizações

## 1. Hierarquia do Catálogo

```text
restaurants (Tenant)
  └── menu_categories (Ex: "Pizzas Tradicionais", "Burgers Artesanais")
        └── menu_items (Ex: "Pizza Família", "X-Bacon Smash", "Combo Casal")
              └── option_groups (Ex: "Sabores", "Ponto da Carne", "Borda")
                    └── option_items (Ex: "Calabresa", "Ao Ponto", "Catupiry")
```

---

## 2. Produtos Fracionados (Meio a Meio / Até 4 Sabores)

- Um `menu_items` com `max_fractions > 1` (2, 3 ou 4) permite seleção fracionada através de um `option_groups` marcado com `is_fraction_selector = true`.
- A soma dos `ratio` das frações escolhidas no pedido deve ser exatamente `1.0` (ex.: `0.5 + 0.5` ou `0.333 + 0.333 + 0.334`).
- **Estratégias de Precificação (`restaurants.fraction_pricing_strategy`):**
  1. `HIGHEST_PRICE`: `MAX(preço_fração_1, preço_fração_2, ...)`.
  2. `AVERAGE_PRICE`: `SUM(preços_frações) / quantidade_frações`.
  3. `PROPORTIONAL_SUM`: `SUM(preço_fração_i * ratio_i)`.
- **Modificadores Globais vs. Locais:**
  - Modificadores globais (ex.: borda recheada) somam integralmente ao preço do item.
  - Observações por fração (ex.: "sem cebola apenas na metade Calabresa") são gravadas dentro de `order_items.fractions_snapshot`.

---

## 3. Grupos de Modificadores (`option_groups`) e Combos

- **Regras de Seleção:**
  - `min_quantity` e `max_quantity`: validados tanto no drawer da UI quanto no servidor (`POST /api/public/orders`).
  - `free_quantity`: primeiros $N$ opcionais selecionados no grupo têm custo `R$ 0,00`; a partir do $(N+1)$-ésimo, cobra-se `additional_price` (ordenados do menor ou maior preço conforme regra fixa: ordenar por `additional_price ASC` para beneficiar o cliente ou aplicar ordem de seleção). Padrão do sistema: cobrar os adicionais excedentes ordenando por `additional_price DESC`? **Definição explícita:** os `free_quantity` itens mais baratos são isentos e os excedentes são cobrados integralmente.
  - `allow_repetition = true`: permite múltiplas unidades do mesmo `option_item` (ex.: `Bacon Extra x2`), respeitando `SUM(quantity) <= max_quantity`.
- **Combos (`is_combo = true`):**
  - Modelados como `menu_items` com múltiplos `option_groups` sequenciais obrigatórios (Etapa 1: Lanche, Etapa 2: Acompanhamento, Etapa 3: Bebida).
  - Preço final = `base_price` + soma dos `additional_price` dos itens selecionados.

---

## 4. Alérgenos, Janelas de Horário e Estoque Concorrente

- **Alérgenos (`allergen_tags`):** Array textual exibido no cardápio e consultado pelo bot WhatsApp (ex.: `['GLUTEN', 'LACTOSE', 'AMENDOIM']`).
- **Disponibilidade por Dia/Horário:** `available_days` (`0..6`) e `available_hours` (`{"start": "11:00", "end": "15:00"}`) avaliados sempre no fuso `restaurants.timezone`.
- **Pausa Rápida:** `is_available = false` em `menu_items` ou `option_items` oculta/bloqueia o item imediatamente.
- **Trava Concorrente (Race Condition):**
  - No checkout (`POST /api/public/orders`), uma transação PostgreSQL executa `SELECT ... FOR UPDATE` nos `menu_items` e `option_items` do pedido antes de gravar `orders` e gerar cobrança Pix.
  - Se qualquer item estiver indisponível ou fora do horário, aborta a transação e retorna `HTTP 409 (ITEM_UNAVAILABLE)`.

---

## 5. Imutabilidade Histórica (Snapshot)

- `order_items` nunca depende apenas de `menu_item_id` (que tem `ON DELETE SET NULL`).
- Campos obrigatórios gravados no momento da compra:
  - `item_name_snapshot`, `unit_price_snapshot`, `fractions_snapshot`, `options_snapshot` e `total_price`.
- Alterações futuras de preço ou exclusão de pratos não afetam pedidos ou relatórios passados.
