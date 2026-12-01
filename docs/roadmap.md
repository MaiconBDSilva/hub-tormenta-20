# Roadmap & Backlog — Hub Tormenta 20

Este documento descreve o planejamento das próximas funcionalidades e melhorias técnicas priorizadas para o portal.

---

## 1. Prioridades de Desenvolvimento

```mermaid
flowchart TD
    A["1ª Prioridade: Agenda When2Meet"] --> B["2ª Prioridade: Biblioteca de Livros"]
    B --> C["3ª Prioridade: CI/CD & Governança"]
    C --> D["4ª Prioridade: Testes Unitários"]
```

---

### 1ª Prioridade: Agenda Estilo *When2Meet* (Próxima Sessão) *(Concluído)*

* **Objetivo:** Facilitar a marcação de sessões da mesa através de uma grade matricial interativa de datas e horários disponíveis.
* **Diferencial Temático:** Em vez de exibir apenas o nome do jogador, as células selecionadas exibem o avatar e nome do herói vinculado (com fallback para conta Google / badge de Mestre).
* **Arquitetura Implementada:**
  - **Rota:** `/agenda` (`portal/src/app/agenda/page.tsx` + `AgendaClient.tsx`).
  - **Coleção no Firestore:** `agendamentos/{agendamentoId}` e subcoleção `agendamentos/{agendamentoId}/votos/{uidUsuario}` com atualização em tempo real via `onSnapshot`.
  - **Heatmap Visual & Quórum:** Células variam em intensidade de cor (pedra $\rightarrow$ âmbar $\rightarrow$ esmeralda) conforme a quantidade de aventureiros confirmados e o quórum mínimo configurável.
  - **Ação do Mestre & Home:** Modal de criação com mini-calendário mensal, botão de "Bater o Martelo" atualizando atomicamente (`writeBatch`) `agendamentos/{id}` e `configuracoes/campanha` para a Home, reabertura de votação, histórico e botão de copiar anúncio formatado para WhatsApp/Discord.

---

### 2ª Prioridade: Biblioteca de Livros & Suplementos (Google Drive)

* **Objetivo:** Disponibilizar o acesso rápido e seguro aos manuais e suplementos da mesa (Tormenta 20 Jogo do Ano, Ameaças de Arton, Atlas de Arton, Guia de NPCs, fichas de apoio).
* **Arquitetura Prevista:**
  - **Rota:** `/livros`.
  - **Armazenamento:** Google Drive compartilhado com pastas organizadas por categoria (Regras, Cenário, Aventuras).
  - **Visualizador:** Leitor embutido com iframe seguro ou visualizador PDF responsivo.
  - **Permissões:** Acesso liberado para jogadores autenticados da mesa.

---

### 3ª Prioridade: CI/CD & Deploy Automático das Regras do Firebase *(Concluído)*

* **Objetivo:** Eliminar a necessidade de publicar manualmente as regras de segurança no console do Firebase e garantir qualidade contínua antes de cada merge.
* **Arquitetura Implementada:**
  - **CI (`.github/workflows/ci.yml`):** Executado em `push` e `pull_request` para `main`, validando paridade entre `firestore.rules` e `portal/firestore.rules`, `typecheck`, `lint`, `npm test`, `npm run build`, `npm run test:rules` (Firestore Emulator com Java 21) e `npm run build:wiki`.
  - **CD (`.github/workflows/deploy-firestore-rules.yml`):** Disparado automaticamente via `deployment_status` (`state == 'success'` em `Production` na Vercel) ou manualmente (`workflow_dispatch`), autenticando via Service Account (`FIREBASE_SERVICE_ACCOUNT`) e aplicando `firebase-tools deploy --only firestore:rules`.

---

### 4ª Prioridade: Suíte de Testes Unitários *(Concluído)*

* **Objetivo:** Garantir que cálculos de regras de Tormenta 20, validações de segurança e conversores de compêndio permaneçam estáveis a cada alteração.
* **Escopo Implementado:**
  - **Framework:** **Vitest** (`portal/vitest.config.ts`) com cobertura V8 (`@vitest/coverage-v8`) e `@firebase/rules-unit-testing`.
  - **Regras T20:** Cálculos puros de perícias extraídos para `portal/src/utilitarios/CalculosPericiasT20.ts` e testados.
  - **Conversores & Sanitização:** `SanitizadorFoundry`, `FormatadorPoderesT20`, `FormatadorEquipamentosT20`, `FormatadorMagiasT20` e `sanitizarPayload`.
  - **Segurança & Serviços:** Validação anti-SSRF em `ValidacaoFoundry.ts`, camada de serviços (`personagensService`, `usuariosService`) com mocks e testes das `firestore.rules` no Emulator.

---

## 2. Melhorias Técnicas & Otimizações de Performance

### 1. Ingestão Estática dos JSONs no Bundle Inicial (Code-Splitting Sob Demanda) *(Concluído)*

#### O Problema Resolvido:
Os arquivos de dados do compêndio (`poderes.json` com 646 poderes, `magias.json` com 200 magias e `equipamentos.json` com 211 itens) eram importados de forma síncrona no topo de suas respectivas abas, inflando o bundle inicial da rota `/personagens/[id]`.

#### Solução Implementada:
- **Lazy Loading / Code-Splitting Dinâmico:** `AbaPoderes.tsx`, `AbaMagias.tsx` e `AbaEquipamentos.tsx` agora carregam os catálogos sob demanda via `import("@/dados/...")` dentro de `useEffect`, disparado apenas quando o modal do compêndio é aberto e o estado em memória ainda está vazio.
- **Cache em Memória & Estado de Carregamento:** Cada aba exibe estado de loading (`carregandoCatalogo`) na primeira abertura e mantém os itens normalizados em estado para aberturas subsequentes sem novo download.
