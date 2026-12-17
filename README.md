# Plataforma Food Service Multi-Restaurante

Sistema SaaS multi-tenant para gestão de estabelecimentos de alimentação (restaurantes, pizzarias, hamburguerias e lanchonetes), integrando **Cardápio Digital PWA (estilo iFood)**, **Agente Inteligente de WhatsApp com Transbordo Humano** e **Painel Operacional / KDS em Tempo Real**.

> **Status do Repositório:** Documentação técnica e funcional completa (Fase 0). Pronto para consumo por agentes construtores, IDEs ou CLIs para início da Fase 1 (migrations, backend e frontend).

---

## Proposta de Valor

- **Multi-Tenant Estrito:** Cada restaurante possui cardápio, zonas de entrega, mesas, equipe, pedidos, finanças e instância de WhatsApp isolados via Row-Level Security (RLS) no PostgreSQL.
- **Dois Canais de Entrada, Um Motor de Pedidos:**
  1. **Cardápio Digital PWA (`/r/:slug`):** Interface mobile-first rápida, acessível por link ou QR Code de mesa, sem login obrigatório, com customização complexa (meio a meio, combos, adicionais) e checkout via Pix dinâmico, cartão ou pagamento na entrega.
  2. **Agente de WhatsApp (IA + Humano):** Atendimento humanizado por texto ou áudio (STT), capaz de tirar dúvidas, enviar o link do cardápio ou montar o pedido diretamente no chat e transferir para atendente humano a qualquer momento.
- **Três Modalidades de Recebimento:** Delivery (raio/bairros), Retirada no Balcão (com PIN) e Consumo na Mesa via QR Code (comanda individual ou compartilhada e proteção antifraude).
- **Operação de Cozinha (KDS) & Impressão Térmica:** Kanban em tempo real com alertas sonoros, SLA de preparo, despacho para motoboys e suporte a impressão térmica ESC/POS (58mm/80mm).

---

## Stack Tecnológica Padronizada

- **Frontend / BFF / Webhooks:** Next.js (App Router), React, TypeScript, Tailwind CSS, Shadcn/UI, Lucide Icons.
- **Banco de Dados, Auth, Realtime & Storage:** Supabase (PostgreSQL + RLS, Supabase Auth, Realtime, Storage).
- **WhatsApp:** Camada desacoplada compatível com **Evolution API v2** e **WhatsApp Cloud API (Meta)**.
- **IA Conversacional & Áudio:** Function Calling estruturado no servidor + transcrição de áudio (Whisper/STT).
- **Pagamentos:** Adapter de gateway Pix/Cartão (conciliação automática via webhook assinado + estorno).
- **Impressão Térmica:** Bridge local ESC/POS (58mm/80mm) + fallback CSS `@media print`.
- **Testes:** Vitest (unitário, regras de negócio e RLS) + Playwright (E2E mobile PWA e KDS).

---

## Mapa da Documentação (Fonte de Verdade)

### Raiz
| Arquivo | Objetivo |
| :--- | :--- |
| [AGENTS.md](AGENTS.md) | Regras de ouro, invariantes de negócio, convenções de código e checklist anti-alucinação para agentes. |
| [SPEC.md](SPEC.md) | Requisitos funcionais e não-funcionais, máquina de estados e regras de negócio consolidadas. |
| [WORKFLOW.md](WORKFLOW.md) | Fluxogramas Mermaid de ponta a ponta (PWA, WhatsApp, Transbordo, KDS, Impressão e Estorno). |

### Especificação Técnica Modular (`docs/`)
| Arquivo | Objetivo |
| :--- | :--- |
| [docs/DATABASE.md](docs/DATABASE.md) | Dicionário de dados completo (19 tabelas), diagrama ER, enums, índices e políticas RLS. |
| [docs/API_CONTRACTS.md](docs/API_CONTRACTS.md) | Contratos REST/RPC, payloads de webhooks (WhatsApp/Pix), Function Calling da IA e códigos de erro. |
| [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Tokens visuais, paleta semântica de status, layout PWA estilo iFood e legibilidade KDS. |
| [docs/AGENT_PERSONA.md](docs/AGENT_PERSONA.md) | System prompt, tom de voz, regras anti-alucinação e gatilhos de transbordo do bot WhatsApp. |
| [docs/MODULE_01_CATALOG.md](docs/MODULE_01_CATALOG.md) | Catálogo complexo, frações (meio a meio), combos, horários, trava concorrente e snapshot imutável. |
| [docs/MODULE_02_FULFILLMENT_TABLES.md](docs/MODULE_02_FULFILLMENT_TABLES.md) | Delivery (raio/bairros), Retirada (PIN), Mesas/QR Code (comanda e antifraude). |
| [docs/MODULE_03_WHATSAPP_BOT.md](docs/MODULE_03_WHATSAPP_BOT.md) | Máquina de estados conversacional, áudio, timeout, fila humana com lock otimista. |
| [docs/MODULE_04_KDS_PRINTING.md](docs/MODULE_04_KDS_PRINTING.md) | KDS em tempo real, SLA, motoboys, impressão ESC/POS 58mm/80mm e heartbeat de loja. |
| [docs/MODULE_05_PAYMENTS_CONTINGENCY.md](docs/MODULE_05_PAYMENTS_CONTINGENCY.md) | Pix dinâmico, cartão, pagamento na entrega, split SaaS vs. conta direta, cupons e estornos. |
| [docs/MODULE_06_PWA_RBAC_TENANCY.md](docs/MODULE_06_PWA_RBAC_TENANCY.md) | PWA sem login obrigatório, painel Superadmin, RBAC e isolamento multi-tenant. |
| [docs/TEST_PLAN.md](docs/TEST_PLAN.md) | Matriz de testes unitários, integração RLS, idempotência de webhooks e E2E. |

---

## Estrutura Alvo do Código (A partir da Fase 1)

```text
/
├── app/
│   ├── r/[slug]/             # Cardápio Digital PWA (Público)
│   ├── admin/                # Painel do Restaurante (KDS, Cardápio, Mesas, WhatsApp, Financeiro)
│   ├── master/               # Painel Superadmin SaaS
│   └── api/                  # Route Handlers (Checkout, Frete, Webhooks WhatsApp/Pix, KDS, Print)
├── components/               # Componentes UI (Shadcn/UI + componentes de domínio)
├── lib/                      # Clientes Supabase, adapters (WhatsApp, Pagamento, IA), cálculos
├── supabase/
│   └── migrations/           # Migrations SQL versionadas + políticas RLS
├── tests/                    # Testes unitários, RLS e E2E (Vitest + Playwright)
└── docs/                     # Especificação técnica modular
```
