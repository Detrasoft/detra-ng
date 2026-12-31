# Changelog

Todas as mudanças relevantes neste projeto serão documentadas aqui.

O formato segue [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/),
e este projeto adere ao [Semantic Versioning](https://semver.org/lang/pt-BR/).

## [0.16.0] — 2026-12-31

### Adicionado

- **`ds-card` (`CardComponent`)**: cartão/painel standalone reutilizável com suporte a variantes (`default`, `subtle`, `elevated`, `outlined`, `ghost`), paddings (`none`, `sm`, `md`, `lg`), cabeçalho opcional (`title`, `subtitle`, `icon`, `[dsCardHeader]`, `[dsCardActions]`), rodapé (`[dsCardFooter]`), estado interativo (`clickable`) e customização completa via tokens CSS `--ds-card-*`.
- **`ds-cta-card` (`CtaCardComponent`)**: cartão de chamada para ação (CTA) de rodapé/encerramento de fluxos com ícone, título, descrição, tons visuais (`brand`, `success`, `warning`, `danger`, `neutral`), destaque pulsante (`[pulse]`), projeção de ações (`ng-content` / `[dsCtaActions]`) e customização completa via tokens CSS `--ds-cta-*`.

## [0.15.0] — 2026-12-28

### Adicionado

- **`ds-md-editor` — Desfazer e Refazer (Undo/Redo)** (TK2026-01917): pilha própria de histórico de snapshots (até 100 entradas, com agrupamento de digitação contínua, suporte a composição IME e restauração da posição do cursor/seleção), atalhos `Ctrl/Cmd+Z`, `Ctrl/Cmd+Shift+Z` e `Ctrl+Y`, interceptação de `beforeinput` (`historyUndo`/`historyRedo`), botões **Desfazer** e **Refazer** na barra (controláveis por `@Input() showHistoryButtons = true`), e API pública (`canUndo`, `canRedo`, `undo()`, `redo()`, `resetHistory()`).

## [0.14.3] — 2026-12-28

### Corrigido

- **`ds-md-editor` — quebras de linha e `<br>`** (TK2026-01912): listas criadas via barra são retiradas de dentro de `<p>` para que os parágrafos e linhas em branco seguintes não percam `<br>` ao salvar; múltiplos `<br>` no mesmo parágrafo, `Enter` junto de `<br>`, blocos aninhados, `\u200B`, linhas em branco iniciais e quebras em itens de lista/checklist/títulos/formatação inline agora preservam a separação ao salvar e reabrir.
- **`ds-md-editor` — Backspace no primeiro item de lista** (TK2026-01912): apagar no início do primeiro `<li>` de `<ul>`/`<ol>` (inclusive quando a linha acima é `<p><br></p>`) converte o item em parágrafo fora da lista em vez de puxar a lista para a linha de cima.

## [0.14.2] — 2026-12-26

### Corrigido

- **`ds-md-editor` — Markdown longo colado** (TK2026-01916): colar com o editor já preenchido punha títulos, listas, `---` e parágrafos dentro do parágrafo do cursor, e a nota salva reabria numa linha só ("nós.---### 1. Título"). Agora o bloco do cursor é dividido e o conteúdo colado entra entre as duas partes; uma frase curta continua entrando no meio do texto. Blocos aninhados (em parágrafo, item ou citação) são salvos em linhas próprias.
- Quebra de linha simples antes/depois de negrito (`**Comentário:**` + linha de baixo) não some mais.
- Markdown de assistentes de I.A. (Gemini, Perplexity, ChatGPT): itens com `*`/`+` e recuados viram `- `, `***`/`___`/`* * *` viram linha, CRLF normalizado e citações `>` de várias linhas formam uma só.

## [0.14.1] — 2026-12-08

### Corrigido

- **Safe area em overlays (Android edge-to-edge / iOS)**: a folha híbrida do `ds-dialog` (mobile/tablet) reserva a barra de navegação do sistema (gestos ou 3 botões) dentro da própria folha, com ou sem rodapé e qualquer que seja o `cardClass` — antes só o `ds-dialog__footer` somava `env(safe-area-inset-bottom)` e folhas sem rodapé (ex.: "Captura rápida") tinham o último item coberto. Diálogos centralizados, maximizados, `ds-confirm-dialog`, toasts, `ds-error-panel`, `ds-image-crop`, modal do `ds-list`, `ds-search-modal`, `ds-flowchart-editor` e o lightbox do `ds-md-editor` respeitam topo, base e laterais (landscape).
- Tokens novos em `tokens/spacing.css`: `--ds-safe-top/-right/-bottom/-left` = `max(env(safe-area-inset-*), var(--safe-area-inset-*))`, cobrindo WebView Android < 140, onde `env()` vem 0 e o SystemBars do Capacitor 8 (`insetsHandling: 'css'`) injeta `--safe-area-inset-*`. Na web valem 0.

## [0.14.0] — 2026-12-07

### Adicionado

- **`ds-fieldset` — fieldset condicional** (TK2026-01840): título com um seletor (switch ou checkbox) que, marcado, revela os campos da seção logo abaixo, deslizando. Ex.: "Possui deficiência?" → campo de detalhes; "Usa medicações?" → lista.
  - `ControlValueAccessor` booleano (`formControlName="hasDisabilities"`), ou `[(checked)]` sem form.
  - `legend`, `description`, `offHint` (texto quando desmarcado), `badge` (ex.: contagem), `toggleStyle` (`switch` | `checkbox`), `variant` (`card` | `plain`), `disabled`, `toggleAriaLabel`.
  - `[locked]` + `lockedHint`: marcado e travado (ex.: há itens na lista, não dá para desmarcar).
  - `[toggleable]="false"`: fieldset comum, sempre aberto, com o mesmo visual.
  - Conteúdo por `<ng-content>` ou preguiçoso com `<ng-template dsFieldsetContent>` (criado na primeira abertura e mantido). Ações no cabeçalho com `<ng-template dsFieldsetActions>` (só aparecem aberto).
  - Acessível: `<fieldset>`/`<legend>`, `role="switch"`, `aria-expanded`/`aria-controls`, corpo `inert` quando fechado; respeita `prefers-reduced-motion`.
  - Tokens: `--ds-fieldset-bg/-border/-radius/-padding/-gap/-shadow/-open-border/-accent/-legend-color/-legend-size/-hint-color/-badge-bg/-badge-color/-switch-off/-duration`.

## [0.13.0] — 2026-12-07

### Adicionado

- **`ds-list` — linhas expansíveis** (`[expandable]="true"`): cada linha ganha um chevron (coluna própria, com `aria-expanded`/`aria-controls`) e, com `expandOnRowClick` (padrão `true`), abre ao clicar na linha (cliques em botões, links, campos e no próprio card, ou com texto selecionado, não contam). Abaixo da linha aparece um card com `#expandTemplate` (corpo) e `#expandFooterTemplate` (rodapé para botões e formulários). No celular o cartão ganha a barra "Mostrar detalhes" e o card abre logo abaixo.
  - `[expandLoader]`: busca preguiçosa do detalhe só quando a linha abre (Observable, Promise ou valor; usa o primeiro valor). Sem loader, o contexto recebe a própria linha. `[expandCache]` (padrão `true`) guarda o detalhe enquanto a linha estiver nos dados.
  - Contexto dos templates (`DsListExpandContext`): `$implicit`/`detail`, `row`, `loading`, `error`, `reload()` e `collapse()`. Carregando aparece um skeleton (ou `#expandLoadingTemplate`); com erro, a mensagem e "Tentar novamente" (ou `#expandErrorTemplate`).
  - `[expandMode]`: `single` (padrão, abrir uma fecha a anterior) ou `multiple`. `(expandChange)` avisa cada abrir/fechar. Métodos `toggleRow`, `expandRow`, `collapseRow`, `collapseAll`, `reloadRow` e `clearExpandCache`.
  - Linhas que saem de `[data]` (troca de página, filtro) fecham sozinhas.
  - Textos configuráveis: `expandLabel`, `collapseLabel`, `expandColumnLabel`, `expandRegionLabel`, `expandErrorMessage`, `expandRetryLabel`.
  - Tokens: `--ds-list-expand-bg/-border/-radius/-shadow/-padding/-gap/-accent/-row-bg/-footer-border/-toggle-color/-toggle-bg-hover`.

## [0.12.0] — 2026-12-04

### Adicionado

- **`ds-textarea` — altura automática** (`[autoResize]="true"`): começa com `rows` linhas e cresce para baixo conforme o texto, sem barra de rolagem; `[maxRows]` limita o crescimento (depois disso rola). Sem `autoResize` continua com `rows` fixo, como antes.
- **`ds-textarea` — recolhido** (`[collapsible]="true"`): aparece como um botão (`collapsedLabel`, senão `label`/`placeholder`) que desliza abrindo o campo com o cursor. Com texto já vem aberto; recolhido com texto mostra um resumo no botão; `collapseWhenEmpty` (padrão `true`) recolhe ao sair do campo vazio. `[expanded]`/`(expandedChange)` para controlar por fora e métodos `expand()`/`collapse()`. A animação vale só para abrir/fechar: aberto, o campo cresce sem transição nem recorte.
- **`ds-search-modal` — `[hideEmptyDetails]`**: esconde também no desktop as tags de detalhe sem valor (no mobile já sumiam).

### Corrigido

- **`ds-textarea`**: a transição do campo deixou de ser `all` (animava propriedades herdadas sem necessidade).

## [0.11.0] — 2026-12-03

### Corrigido

- **Tokens do checkbox do `ds-dropdown [multiple]`**: `--dropdown-check-border`/`--dropdown-check-surface` agora estão no `tokens/theme.css` publicado (o da 0.10.2 ficou só em `src/lib/tokens`), então no tema escuro a caixa vazia tem borda clara e fundo translúcido em vez de branco.

## [0.10.2] — 2026-12-01

### Corrigido

- **`ds-dropdown [multiple]` — checkbox visível**: a caixa não herda mais `--input-border` (branco no glass do NivoFy). Borda média de 1,5px (`--dropdown-check-border`, `#94a3b8` no claro), fundo próprio (`--dropdown-check-surface`), borda azul no hover, e na linha ativa azul a caixa ganha borda branca (vazia ou marcada). Marcado continua fundo primário com check branco. Tokens novos nos temas claro e escuro.

## [0.10.1] — 2026-11-30

### Corrigido

- **`ds-md-editor` — Checklist**: cada item é um bloco próprio (`div.md-check-item` com a caixa fora do fluxo). Enter cria um item novo (no meio do texto, o resto desce), Enter em item vazio sai da lista, Backspace no início devolve o item a parágrafo e junta com o anterior, Delete no fim puxa o próximo. Marcar/desmarcar salva também nos itens vindos do Markdown; `- [ ]` vazio sobrevive ao salvar; no modo leitura a caixa não muda.
- **`ds-md-editor` — botão Checklist**: converte todas as linhas da seleção (parágrafos ou trechos entre `<br>`); se todas já são itens, voltam a parágrafo. Títulos, listas, código e tabelas no meio ficam como estão.
- **`ds-md-editor` — Negrito/Itálico sem seleção**: o botão acende com o estado de digitação do navegador; o espaço antes/depois do trecho fica fora das marcas (`abc **forte**`, não `abc**forte**`).

### Adicionado

- **`ds-md-editor` — imagem em tela cheia**: pinça (até 5×), duplo toque/duplo clique (1× ↔ 2,5×), roda/pinça do trackpad e arrastar quando ampliada, sem sair da tela. Toque simples sem zoom fecha; ampliada, só o X.

## [0.10.0] — 2026-11-30

### Adicionado

- **`ds-list` itens por página**: seletor no rodapé com `[pageSizeOptions]` (padrão `10, 25, 50, 100`; `[]` esconde) e rótulo `pageSizeLabel` ("Por página"). A escolha é salva no `localStorage` **por grid** (chave `ds-list-page-size-<listId>`) e restaurada ao voltar à tela; sem `listId` fica só em memória. Trocar o tamanho volta para a página 1 e emite `(pageSizeChange)`; na paginação no servidor o valor restaurado também é emitido para o consumidor refazer a busca.
- Helpers exportados `DS_LIST_PAGE_SIZE_OPTIONS`, `readDsListPageSize(listId, fallback?)` e `writeDsListPageSize(listId, size)` para quem busca a 1ª página no servidor antes de a grid existir.
- O rodapé de paginação aparece também com uma página só quando o total passa da menor opção, para dar acesso ao seletor.

## [0.9.0] — 2026-11-29

### Adicionado

- **`ds-datepicker` modo intervalo** (`selectionMode="range"`, estilo reserva de hotel): o 1º clique marca o início e mantém o calendário aberto, o hover pinta a faixa provisória (`.ds-datepicker__day--in-range`, `--range-start`, `--range-end`), o 2º clique fecha o intervalo em ordem cronológica, emite `{ start, end }` no `ngModel`/`formControl` e em `(rangeChange)` e fecha. Campo mostra `dd/mm/aaaa — dd/mm/aaaa` (`rangeSeparator`). Fechar com só o 1º clique volta ao último intervalo confirmado. Novo tipo exportado `DateRangeValue`.
- **`ds-datepicker` vários meses**: `[numberOfMonths]="1 | 2 | 3"` renderiza meses consecutivos lado a lado (`--ds-dp-months`), navegando juntos. Em telas ≤ 640px sempre 1 mês.
- **`ds-dropdown [multiple]="true"`**: valor vira array (`writeValue(null)` → `[]`), cada clique alterna o item e o painel continua aberto, caixa de seleção `.ds-dropdown__check` em cada opção, barra com "Limpar" (`clearLabel`) quando há seleção, e o botão fechado mostra o 1º rótulo + badge `+N`. Métodos `getSelectedItems()` e `clearSelection()`.
- Tokens: `--datepicker-bg`, `--datepicker-border`, `--datepicker-shadow`, `--datepicker-text`, `--ds-datepicker-accent`, `--ds-datepicker-range-bg`, `--ds-dropdown-check-bg`, `--ds-dropdown-badge-bg/-text`.
- Testes unitários (Jasmine) do datepicker e do dropdown múltiplo; `npm test -- <app-host>` roda os specs dentro de um app Angular (ver `scripts/run-specs.mjs`).

### Corrigido

- **`ds-datepicker` preso no container**: o calendário agora abre no `body` via CDK Overlay (posição conectada ao campo com fallback cima/baixo e esquerda/direita, `withPush` e margem de 8px), então não gera mais rolagem interna em modais com `overflow: auto`.
- **`ds-datepicker` transparente**: fundo opaco `var(--datepicker-bg, var(--dropdown-bg, #fff))` (no escuro, reserva `#0f1a36`), borda e sombra próprias.
- **`ds-datepicker` não fechava ao clicar fora dentro de `ds-dialog`**: troca do `document:click` por backdrop transparente do overlay + `Escape` pelo `keydownEvents()`, com trava de 180ms para o clique no ícone não reabrir. Overlay destruído no `ngOnDestroy`.
- **`ds-dropdown`**: overlay com `disposeOnNavigation: false` (mudar query params não fecha mais o painel por fora).
- `base/global.css`: `.cdk-overlay-container` e `.cdk-overlay-pane` com `z-index: 100000` (as regras que estavam no CSS do dropdown não valiam por causa do encapsulamento).

## [0.8.1] — 2026-11-28

### Adicionado

- **`ds-button`**: `variant="warning"` (amarelo `--color-warning`, hover `--color-warning-dark`, texto escuro `--btn-warning-text` com padrão `#3d2e00` para manter contraste). Usado em ações reversíveis que pedem atenção, como "Arquivar conta".

## [0.8.0] — 2026-11-28

### Adicionado

- **`ds-dropdown`**: inputs `optionIcon` (padrão `'icon'`, cai em `icone`/`icon`) e `optionColor` (padrão `'color'`). Opção com ícone FontAwesome (`fa-solid fa-...`) mostra o ícone, colorido por `option[optionColor]` quando informado; opção só com cor mostra uma bolinha. Vale no botão fechado e em cada item da lista.
- **`ds-list`**: `@Input() groupOrder` (ex.: `['banking', 'cards', 'broker', 'archived']`). Com `groupBy`, os grupos da tabela e dos cards seguem essa sequência; grupos fora da lista vêm depois, na ordem de aparição.
- **`ds-list` só com cards**: com `cardTemplate` e nenhuma `ds-list-column`, a tabela (e seu `<thead>` vazio) não é montada e os cards aparecem também no desktop.
- **`ds-list`**: cabeçalho de grupo glass, com tokens `--ds-list-group-header-bg/-border/-padding/-radius/-blur/-shadow/-color`, `--ds-list-group-row-bg` e `--ds-list-group-cell-padding` (dá para zerar a caixa quando o app usa `groupHeaderTemplate` próprio).

### Corrigido

- **`ds-dialog` destruído ao mudar query params**: novo `@Input() disposeOnNavigation`, agora `false` por padrão (antes o overlay era sempre destruído em qualquer navegação, inclusive `router.navigate([], { queryParams })` na mesma rota, deixando a gaveta quebrada). O overlay continua sendo destruído no `ngOnDestroy`. Se o overlay for destruído por fora, o componente sincroniza o estado (`isOpen` volta a abrir) e emite `onClose`.
- **`ds-selectbutton`**: no desktop (≥ 641px) o rótulo fica sempre em uma linha ("Dinheiro em espécie"): colunas da grade com no mínimo a largura do conteúdo (`--ds-select-cols`) e itens do modo `auto` passam para a linha de baixo em vez de cortar. No mobile (≤ 640px) a grade divide o espaço e o texto pode quebrar.

## [0.7.0] — 2026-11-27

### Adicionado

- **`ds-selectbutton` (`SelectButtonComponent`)**: seletor inline com todas as opções visíveis (sem dropdown) e ícones FontAwesome por opção. API no estilo do `ds-dropdown` (`options`, `optionLabel`, `optionValue`, `optionIcon`, `optionDisabled`), `multiple`, `allowEmpty`, `iconPosition` (`left`/`top`), `columns` (`'auto'` ou número, para grades simétricas), `size` (`sm`/`md`/`lg`), `label`/`hint`/`error`/`required`, `disabled` e `locked` (somente leitura). `ControlValueAccessor` (`formControlName`, `[(ngModel)]`) e `@Output() valueChange`. Acessível: `role="radiogroup"` + `aria-checked` com setas/Home/End no modo simples, `role="group"` + `aria-pressed` no `multiple`. Tipos exportados: `SelectButtonOption`, `SelectButtonSize`, `SelectButtonIconPosition`, `SelectButtonColumns`. Visual configurável por tokens `--ds-selectbutton-*`.

### Corrigido

- **`ds-toast` transparente/ilegível**: a mensagem deixou de usar `--color-surface` e `--color-text-secondary` (que em temas de vidro ficam quase transparentes ou indefinidos). Agora usa tokens próprios com fallback sólido: `--ds-toast-bg` (`#ffffff`; `#16203a` em `html.dark`), `--ds-toast-text`, `--ds-toast-text-secondary`, `--ds-toast-title`, `--ds-toast-border`, `--ds-toast-backdrop` (`blur(18px) saturate(150%)`), `--ds-toast-shadow`, `--ds-toast-close` e `--ds-toast-close-hover-bg`. A borda esquerda continua com a cor semântica da variante.
- `--z-toast` passou de `500` para `100010`: o toast fica acima do `cdk-overlay-container` (100000), de diálogos e de barras fixas.

## [0.6.33] — 2026-11-25

### Adicionado

- **Skeleton em todos os componentes**: novo input `[skeleton]` em todos os 24 componentes `ds-*` (inclusive `ds-tab`), via host directive única (`DsSkeletonDirective`). Liga e desliga o estado de carregamento preservando o layout: formulários viram "ossos" no formato real dos campos; `ds-list`, `ds-tree`, `ds-organization-chart` e `ds-calendar` mostram linhas e nós de placeholder; `ds-dialog` e `ds-tab` cobrem o conteúdo projetado.
- **`ds-skeleton`**: peça avulsa (`variant`: `text`, `title`, `circle`, `rect`, `button`; `lines`, `width`, `height`, `radius`) para montar placeholders de telas inteiras.
- **`[dsSkeleton]` + `data-sk`**: a mesma mecânica para elementos próprios do app (`data-sk`, `data-sk="text|circle|pill"`, `data-sk-hide`).
- Enquanto ativo, o componente recebe `aria-busy="true"` e `inert` (sem foco nem clique).

### Alterado

- Folha de estilo do skeleton injetada uma única vez por documento (com suporte a `CSP_NONCE`) e só animando `opacity`; sem animação com `prefers-reduced-motion`, com `.ds-sk-static` ou em aparelhos com até 2 núcleos ou 2 GB de RAM.
- `ds-autocomplete`, `ds-search` e `ds-search-modal`: o "Carregando…/Buscando…" com spinner virou linhas de skeleton.
- `ds-calendar`: `[loading]` continua funcionando e agora usa o skeleton compartilhado (o shimmer próprio com repaint por frame foi removido).

## [0.6.32] — 2026-11-24

### Adicionado

- **ImageCropComponent (`ds-image-crop`)**: Novo componente standalone e híbrido para recorte interativo de imagens com suporte a desktop (mouse drag, wheel zoom, rotações) e mobile/tablets (touch pan, pinch-to-zoom com 2 dedos, high-DPI canvas rendering).
- Suporte a múltiplos formatos (`png`, `jpeg`, `webp`), formas (`circle`, `round-rect`, `rect`), preview ao vivo e exportação de arquivo pronto para upload.

## [0.6.14] — 2026-08-17


### Adicionado

- **OrganizationChart**: Adicionados botões e eventos de reordenação de cards e setores na mesma hierarquia (`(nodeMoveUp)` e `(nodeMoveDown)`).
- **OrganizationChart**: Adicionado suporte a links de portfólio/site nos cartões de colaboradores e membros.
- **Dropdown**: Adicionada funcionalidade de filtro de busca interno com `[enableSearch]` e `[searchPlaceholder]`.
- Publicação e atualização dos componentes do Design System DetraSoft.
