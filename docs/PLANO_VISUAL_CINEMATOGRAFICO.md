# Plano técnico — camada visual cinematográfica do Metchess

**Status:** planejamento técnico aprovado para execução incremental  
**Repositório:** `mateusccunha2024-ai/xadrez-tutor`  
**Branch de trabalho:** `dev` (não publicar diretamente em `main` durante a execução)  
**Objetivo:** incorporar seis técnicas visuais inspiradas em renderização 3D ao Metchess, mantendo o produto 2D, rápido, acessível e compatível com Android e navegador.

---

## 1. Resumo executivo

O Metchess já usa Preact + TypeScript, CSS, SVG, Chessground e Capacitor. Já existem temas, fundos SVG, texturas de tabuleiro, efeitos de movimento, animações e uma bateria Playwright de desempenho. Portanto, não se deve introduzir automaticamente um motor 3D/WebGL ou uma dependência pesada: isso aumentaria o tamanho, o consumo de bateria e o risco de regressão no tabuleiro.

A proposta é construir uma **camada visual cinematográfica 2.5D**, usando recursos nativos da stack atual (CSS, SVG, gradientes, texturas raster leves quando justificadas e geração procedural determinística). O tabuleiro e as peças continuam sendo elementos funcionais do Chessground; os efeitos decorativos nunca podem interceptar toques, alterar coordenadas, prejudicar leitura ou interferir na lógica do jogo.

As técnicas serão adaptadas assim:

1. **Instanciamento procedural:** gerar e reutilizar elementos decorativos repetidos (grãos, partículas ambientais, pontos de luz, motivos e detalhes de cenário) com sementes determinísticas, limites de quantidade e renderização sob demanda. Não duplicar 64 casas nem 32 peças em uma camada paralela.
2. **Texturas PBR:** criar materiais 2.5D inspirados em PBR — base color, roughness visual, normal/relief simulado e variação de brilho — por meio de SVG/CSS e mapas compactos. Não alegar PBR físico real sem renderer 3D.
3. **Reflexos planares:** simular reflexos locais e controlados em superfícies selecionadas (moldura, vidro, metal, mármore e peças compatíveis), com pseudo-elementos/gradientes; sem espelhar o tabuleiro inteiro nem criar superfícies animadas de alto custo.
4. **Bloom emissivo:** halo aditivo/suave em elementos que realmente emitem luz (neon, seleção, xeque, promoção, recompensa), com fallback sem blur e limites para evitar excesso de brilho.
5. **Luz volumétrica:** feixes de luz estilizados em fundos/cenas específicas, preferencialmente SVG/gradientes estáticos e com animação opcional reduzida; nunca sobre texto ou casas de forma a reduzir contraste.
6. **Color grading:** camada final de tratamento cromático por tokens/filtros leves, aplicada a cenários e fundos elegíveis, com perfis coerentes por tema e sem alterar cores semânticas de avaliação, alertas, coordenadas ou peças.

## 2. Princípios e restrições não negociáveis

- **Prioridade funcional:** regras, seleção, arrasto, premove, promoção, relógio, acessibilidade e legibilidade do tabuleiro têm precedência sobre estética.
- **Mobile-first:** validar Android pequeno, Android intermediário, tablet e desktop; não presumir GPU potente.
- **Progressive enhancement:** cenário básico legível sempre disponível; cada efeito pode ser desativado individualmente e o sistema deve degradar para CSS simples.
- **Respeito às preferências:** obedecer `prefers-reduced-motion`, ao controle de animações já existente e a um modo de efeitos visuais reduzidos.
- **Bateria e memória:** não manter RAF, filtros animados, observers ou partículas ativos fora da tela/estado em que são necessários.
- **Sem dependência 3D pesada nesta fase:** qualquer proposta de WebGL/Three.js exigiria benchmark separado e aprovação técnica explícita.
- **Conteúdo original/licenças:** não copiar materiais, tabuleiros, peças, efeitos ou identidade visual proprietária de Chess.com/Lichess. Manter créditos e licenças dos assets usados.
- **Sem regressões de UX:** preservar temas, coleção, loja, inventário, contraste alto e tamanhos de fonte/layout.
- **Sem mudanças no backend/economia:** esta fase é visual; não alterar moedas, permissões, progresso, contas ou compras.
- **Sem publicação direta:** implementar e validar em `dev`; só promover para `main` depois de revisão e autorização do responsável.

## 3. Auditoria inicial da arquitetura

### Evidências observadas no repositório

- `package.json`: Preact 11, TypeScript, Vite, Chessground, Capacitor; testes Vitest e E2E Playwright.
- `src/main.tsx`: carrega tokens, UI, ícones, motion, temas, fundos, coleção e configurações.
- `src/ui/themes.ts`: catálogo de temas e paletas semânticas, incluindo alto contraste.
- `src/ui/fundos.ts`: fundos SVG próprios, gerados sob demanda, com gradientes, ruído e vinheta.
- `src/ui/boards.ts`: catálogo de tabuleiros originais com SVG, gradientes e texturas.
- `src/ui/motion.ts` e `src/ui/motion.css`: preferências de movimento, limites de partículas e animações orientadas a transform/opacity.
- `src/ui/cinema.ts` e `src/ui/cinema.test.ts`: já existe um módulo de coreografia de lances (lance, captura, xeque, promoção e mate), com enquadramento, partículas e vibração. Ele trata da lógica/temporização das cenas, não de um pipeline de materiais/iluminação; a nova camada deve integrá-lo e reutilizar seus limites, sem duplicar sua lógica.
- `src/app/App.tsx`: shell responsivo com layout mobile/tablet/PC.
- `e2e/perf-animacoes.cjs`: medição de FPS, p95, quadros travados, tarefas longas, layouts, estilos, repouso e vazamentos em Pixel 5 simulado com CPU throttling.

### Conclusão da auditoria

A base existente permite uma evolução incremental sem trocar a stack. Há sobreposição com texturas, iluminação de tabuleiro, fundos e animações atuais; a primeira etapa de código deve consolidar e estender esses mecanismos, não criar um segundo sistema concorrente. O módulo `cinema.ts` existente é uma coreografia de eventos de xadrez, não uma engine gráfica: deve ser preservado como fonte de eventos para efeitos visuais. A auditoria completa de componentes e estilos específicos será aprofundada no início de cada etapa antes de editar arquivos.

### Baseline executado em 26/12/2026 (branch `dev`, clone de validação)

- `npm ci`: concluído; npm reportou 7 vulnerabilidades (4 moderate, 3 high) e avisou que scripts de instalação de `esbuild`, `onnxruntime-node` e `protobufjs` não estavam aprovados na política de scripts do npm. Isso deve ser investigado sem executar `npm audit fix --force` nem atualizar dependências nesta fase visual.
- `npm test` sem ajuste: 104/107 arquivos passaram; 1.123 testes passaram e 3 falharam. O teste Maia falhou porque os modelos não estavam baixados; puzzles/update excederam o timeout padrão de 5 s sob 107 workers.
- Após baixar os modelos com `node scripts/fetch-maia.mjs` e limitar concorrência, `npx vitest run --maxWorkers=2 --testTimeout=30000 --exclude src/bots/maia.test.ts` passou: 106/106 arquivos e 1.121/1.121 testes. O teste Maia continua com incompatibilidade de caminho no Windows (`new URL` chega ao ONNX Runtime como `/C:/...`); não foi alterado por estar fora do escopo visual. Os modelos permanecem apenas no clone local, sem serem adicionados ao Git.
- `npm run build`: passou (TypeScript + Vite). Avisos existentes: chunk JS principal ~899 kB (311.5 kB gzip), WASM ONNX ~14.85 MB e aviso de chunk >500 kB; há aviso de import dinâmico ineficaz de Capacitor.
- `npm run admin:build`: passou.

Esses resultados são baseline anterior a qualquer alteração funcional desta iniciativa; não devem ser atribuídos aos seis efeitos.

## 4. Arquitetura proposta

### 4.1 Módulos existentes e pontos de extensão

A auditoria do branch `dev` confirmou que a camada visual já está organizada em arquivos próprios. Não criar um segundo diretório de cinema nem duplicar mecanismos:

- `src/ui/cinema.ts`: lógica pura de leitura de cenas e geração de partículas; ampliar com PRNG determinístico e parâmetros de qualidade.
- `src/ui/CinemaFx.tsx`: composição dos efeitos por evento do tabuleiro; consumir sementes/limites de forma estável e coordenar reflexos, bloom e feixes.
- `src/ui/cinema.css`: animações, pulsos, luzes e moldura; adicionar materiais/iluminação sem aumentar filtros contínuos.
- `src/ui/Board.tsx`: integração do Chessground, overlays, parallax e cenas; manter todos os overlays decorativos com `pointer-events: none`.
- `src/ui/boards.ts`: catálogo de tabuleiros SVG; estender com metadados de material, roughness visual, relevo e reflexo por superfície.
- `src/ui/boardfx.css`: sombra e profundidade das peças; concentrar nele os estilos de material que dependem do tabuleiro/peça.
- `src/ui/motion.ts` e `src/ui/motion.css`: reduced motion, limites de partículas e animações; reutilizar o contrato existente.
- `src/ui/themes.ts` / `src/ui/tokens.css`: paletas e tokens semânticos; adicionar tokens de grading sem alterar cores de avaliação/alertas.

Só extrair um módulo novo quando houver lógica compartilhada real e testes que justifiquem a separação. Não criar `types/settings/capabilities/lifecycle` vazios.

### 4.2 Contrato conceitual

Um perfil de cena deve declarar:
- identificador estável e versão;
- superfície/alvo permitido;
- material e paleta;
- efeitos ativos;
- intensidade e limites;
- fallback estático;
- preferência de movimento;
- nível de qualidade (alto, equilibrado, econômico);
- modo de acessibilidade/alto contraste.

Os componentes não devem manipular diretamente filtros complexos. Devem consumir tokens/classes e contratos centralizados.

### 4.3 Perfis de qualidade

- **Econômico:** sem blur animado, sem partículas ambientais contínuas, texturas simplificadas, iluminação estática.
- **Equilibrado (padrão):** materiais 2.5D leves, reflexos discretos e bloom restrito a estados pontuais.
- **Alto:** maior resolução de textura e detalhes ambientais limitados; nunca sacrificar input ou estabilidade do tabuleiro.

O perfil deve poder ser alterado pelo usuário. A detecção automática pode sugerir um perfil, mas não deve sobrescrever repetidamente uma escolha explícita.

## 5. Plano de implementação por etapas

### Etapa 0 — baseline, inventário e proteção contra regressões

**Objetivo:** registrar como o app funciona antes das alterações.

Tarefas:
- mapear componentes/telas que usam tabuleiro, fundos, peças, temas, coleção e efeitos;
- localizar testes existentes para temas, tabuleiro, fundos, animações, acessibilidade e responsividade;
- executar instalação reproduzível, testes unitários, build web, build admin, E2E e bateria de performance disponíveis;
- registrar falhas preexistentes separadamente, sem atribuí-las às mudanças;
- obter screenshots de referência para telas-chave e anotar métricas de baseline;
- confirmar comportamento do modo reduced motion e alto contraste.

Critérios de saída:
- baseline documentado;
- testes e comandos conhecidos;
- riscos e arquivos de integração identificados;
- nenhuma mudança visual ainda.

### Etapa 1 — fundação procedural

**Técnica 1: instanciamento procedural**

Tarefas:
- criar geradores determinísticos com seed estável por tema/cena;
- reutilizar definições de padrões e evitar recalcular SVG em cada render;
- limitar densidade, tamanho e número de elementos;
- gerar elementos apenas quando a cena estiver ativa/visível;
- adicionar limpeza e cache limitado;
- não instanciar peças ou casas de xadrez em duplicidade.

Testes:
- mesma seed produz a mesma saída;
- seeds distintas podem produzir variações;
- limites de quantidade nunca são ultrapassados;
- cache não cresce sem limite;
- montagem/desmontagem não deixa elementos ou listeners residuais;
- o tabuleiro continua interativo.

### Etapa 2 — materiais PBR-inspired

**Técnica 2: texturas PBR**

Tarefas:
- definir paleta base, microtextura, roughness visual, relevo e highlight por família de material;
- mapear materiais para madeira, mármore, ardósia, metal, couro, vidro e cristal já presentes na coleção;
- preferir assets pequenos e reutilizáveis; SVG/CSS quando equivalentes;
- criar fallback de cor/gradiente sem textura;
- garantir que o material não mude a leitura das casas ou o contraste das peças.

Testes:
- snapshots/asserções de material por ID;
- URLs/assets válidos e sem 404;
- dimensões e peso dentro do orçamento definido na etapa 0;
- contraste e legibilidade nos temas claro, escuro e alto contraste;
- regressão de coleção, desbloqueio e seleção de tabuleiro.

### Etapa 3 — reflexos planares

**Técnica 3: reflexos planares**

Tarefas:
- aplicar reflexo estilizado somente a superfícies aprovadas;
- manter reflexo em pseudo-elemento não interativo (`pointer-events: none`);
- controlar ângulo, opacidade e área pelo material;
- desligar ou reduzir no perfil econômico e reduced motion;
- impedir que o reflexo cubra notação, coordenadas, setas ou peças.

Testes:
- reflexo não altera hit-testing nem drag/drop;
- clipping correto em bordas arredondadas;
- sem overflow/scroll inesperado;
- sem animação contínua quando a cena está parada;
- validação visual em portrait, landscape, tablet e desktop.

### Etapa 4 — bloom emissivo

**Técnica 4: bloom emissivo**

Tarefas:
- criar tokens de emissão por estado e material;
- reservar bloom para neon, seleção, xeque, promoção e feedback de recompensa;
- limitar blur, área, camadas e duração;
- oferecer fallback por contorno/gradiente quando blur for caro ou indisponível;
- evitar usar bloom em toda peça ou texto.

Testes:
- estados de xeque/seleção continuam distinguíveis sem bloom;
- preferência de movimento reduz animação, não feedback essencial;
- sem halos excessivos em alto contraste;
- orçamento de FPS, p95 e quadros travados cumprido.

### Etapa 5 — luz volumétrica

**Técnica 5: luz volumétrica**

Tarefas:
- implementar feixes estilizados em fundos/cenas específicas usando SVG/gradientes estáticos;
- movimento ambiental, se usado, deve ser lento, curto, opcional e suspenso fora da viewport;
- nunca aplicar feixe por cima de conteúdo crítico;
- definir máscaras/limites para não atravessar o tabuleiro de forma distrativa;
- fallback sem blur e sem animação.

Testes:
- leitura de texto e tabuleiro permanece intacta;
- animação suspende ao sair da tela e ao trocar de rota;
- sem observers/RAF vazando;
- perfis econômico/equilibrado/alto respeitados.

### Etapa 6 — color grading

**Técnica 6: color grading**

Tarefas:
- criar perfis por atmosfera/material (ex.: clássico quente, porcelana fria, cosmos, floresta, neon);
- preferir tokens e camadas de fundo a filtros globais;
- não alterar cores semânticas de lances, alertas, xeque, foco e acessibilidade;
- não aplicar filtro global sobre o tabuleiro ou UI de texto;
- permitir desligar o grading e respeitar alto contraste.

Testes:
- tokens semânticos permanecem inalterados;
- tema claro/escuro/alto contraste continuam legíveis;
- perfis não modificam estado funcional nem cor de feedback;
- screenshots de comparação aprovados.

### Etapa 7 — integração, calibração e validação final

Tarefas:
- integrar os seis recursos nos temas/fundos/coleções apropriados;
- adicionar controles de qualidade e intensidade em Configurações, se a auditoria confirmar local adequado;
- atualizar a tela de demonstração de design sem introduzir dependências de produção;
- rodar a bateria completa de testes e a de performance;
- corrigir regressões antes de seguir;
- validar APK em aparelho Android real, além do navegador emulado;
- revisar acessibilidade, licença, bundle e carregamento de assets;
- atualizar CHANGELOG e ROADMAP;
- preparar PR para `main`, sem merge/publicação automática antes da aprovação.

## 6. Matriz de testes e aceite

### Testes automatizados obrigatórios

- `npm ci`
- `npm test`
- `npm run build`
- `npm run admin:build`
- `npm run e2e`
- `npm run e2e:faseM` quando aplicável ao estado atual da branch
- `npm run perf:anim` (ou escopo equivalente com perfis completos)
- checks de lint/typecheck disponíveis no CI.

### Critérios de performance

Usar os orçamentos existentes de `e2e/perf-animacoes.cjs` como baseline, sem afrouxá-los para fazer a implementação passar:
- CPU 4x: FPS mínimo 50, p95 máximo 34 ms, quadros travados máximo 10%, layouts extras máximo 25, tarefas longas máximo 1;
- CPU 6x: FPS mínimo 40, p95 máximo 50 ms, quadros travados máximo 25%, layouts extras máximo 25, tarefas longas máximo 2;
- repouso: no máximo 5 layouts/s e 5 recálculos de estilo/s nas telas cobertas pelo teste;
- zero overlays de efeito órfãos, animações finitas indevidamente ativas ou classes temporárias esquecidas;
- sem erro de console/pageerror durante cenários cobertos.

Esses números são gates automatizados de regressão, não substituem medições em Android real. Registrar tamanho do bundle e assets antes/depois e justificar qualquer aumento.

### Validação manual em Android real

- tabuleiro: selecionar, arrastar, soltar, premove, promoção, roque, capturas e orientação;
- telas de jogar, análise, puzzles, lições, perfil/coleção;
- alternar temas e peças durante uso;
- retrato/paisagem e retomada após segundo plano;
- animações desligadas e reduced motion;
- modo alto contraste;
- aparelho de entrada/intermediário e tablet, quando disponíveis.

### Definição de pronto

Uma etapa só é concluída quando:
1. implementação está no branch de trabalho;
2. testes específicos passam;
3. build passa;
4. E2E relevante passa;
5. performance não ultrapassa os gates;
6. revisão de código não encontra falhas CRITICAL/HIGH;
7. evidências/logs são registrados;
8. a documentação é atualizada.

A entrega final só acontece após todas as seis técnicas, integração e validação completa. Se não houver acesso a aparelho físico, essa limitação deve ser declarada; emulação não pode ser apresentada como teste físico.

## 7. Riscos e mitigação

| Risco | Mitigação |
|---|---|
| Efeitos prejudicam a interação do tabuleiro | camadas não interativas, testes de hit-testing e E2E de lances |
| Queda de FPS/bateria | perfis de qualidade, suspensão fora da viewport e limites de partículas |
| Filtros reduzem contraste | grading localizado, tokens semânticos preservados e teste de alto contraste |
| Assets aumentam APK | SVG/CSS primeiro, assets compactos, medir bundle |
| Incompatibilidade WebView | fallback CSS simples e teste em Android real |
| Duplicação de mecanismos existentes | consolidar com fundos/boards/motion atuais |
| Confusão entre PBR real e simulação | documentar como PBR-inspired 2.5D, sem alegação de renderer físico |

## 8. Sequência de entrega

A execução seguirá rigorosamente a ordem: **baseline → procedural → materiais → reflexos → bloom → volumetria → grading → integração e validação**.

Ao concluir cada etapa, registrar:
- arquivos alterados;
- decisões técnicas;
- comandos executados;
- resultado de cada teste;
- falhas corrigidas ou pendentes;
- evidência/commit correspondente.

Nenhuma etapa com falha bloqueadora será marcada como concluída. Nenhum resultado parcial será anunciado como versão final. A entrega consolidada será feita apenas após todos os gates acima passarem.

## 9. Registro de execução

**Estado geral:** seis técnicas implementadas e validação automatizada concluída na branch `dev`. Nenhuma alteração foi promovida para `main`; validação em aparelho Android físico ainda não foi executada.

| Etapa | Estado | Evidência |
|---|---|---|
| 0 — Baseline e auditoria | Concluída | Builds web/admin passaram; arquitetura existente mapeada. A primeira execução local de testes encontrou dependência Maia ausente e timeouts de 5 s; a execução completa do GitHub Actions passou após os pré-requisitos de CI. |
| 1 — Instanciamento procedural | Concluída | PRNG com seed por cena, variação por sequência, limites preservados e testes de determinismo. CI completo passou. |
| 2 — Texturas PBR-inspired | Concluída | Perfis de material por tabuleiro e camadas CSS de roughness, relief e grain. Testes de perfil e aplicação de variáveis passaram; CI completo passou. |
| 3 — Reflexos planares | Concluída | Reflexo em gradiente controlado pela reflectividade do material, restrito ao fundo do tabuleiro. Testes/build remotos passaram. |
| 4 — Bloom emissivo | Implementada; unitários/build CI aprovados | Intensidade por evento, glow para material emissivo e fallback de CSS. E2E/performance ainda pendentes. |
| 5 — Luz volumétrica | Implementada; unitários/build CI aprovados | Feixe de promoção com dispersão suave por pseudo-elementos, blur limitado e fallback sem blur. E2E/performance ainda pendentes. |
| 6 — Color grading | Implementada; unitários/build CI aprovados | Perfis cromáticos por tema aplicados apenas ao fundo do tabuleiro; alto contraste sem tint. E2E/performance ainda pendentes. |
| 7 — Integração e validação final | Automatizada concluída; Android físico pendente | 107/107 arquivos e 1.139/1.139 testes unitários aprovados; build aprovado; E2E 15/15 aprovado; performance 4x/6x aprovada. Validação física Android ainda pendente. |

### Observações de implementação

- A execução local no Windows teve uma incompatibilidade preexistente no teste Maia: o caminho `file://` é entregue ao ONNX Runtime como `/C:/...`. O workflow Linux baixou os modelos e executou a suíte com sucesso; nenhum teste ou modelo Maia foi removido do projeto.
- O build existente já reportava chunk principal acima de 500 kB e WASM ONNX de aproximadamente 14,85 MB. Esses avisos são baseline e devem ser comparados, não escondidos ou usados para relaxar limites.
- O npm reportou 7 vulnerabilidades de dependências (4 moderadas e 3 altas). Não foi executado `npm audit fix` nem alterada a árvore de dependências, pois isso seria uma mudança de escopo e poderia introduzir regressões.
- A prévia da branch `dev` é publicada em `https://dev.metchess.pages.dev`; a branch de produção `main` não foi alterada.
- Foi criado o workflow `.github/workflows/visual-validation.yml`, restrito ao branch `dev`, para instalar Chromium, executar E2E e medir as animações nos perfis de CPU 4x e 6x, com relatório de performance como artefato.

### Resultado final da validação automatizada

- E2E: 15/15 cenários passaram em Chromium.
- Performance: perfis de CPU 4x e 6x, em emulação Pixel 5; 15 cenas entre 58 e 60 FPS, P95 de 17 ms, 0 tarefas longas, 0 layouts extras e 0–1% de quadros travados. Todos os limites passaram.
- Repouso: Início, Jogar, Treinar, Ranking e Perfil ficaram em 0 layouts/s e 0 estilos/s após a janela de estabilização.
- Vazamentos: 0 overlays, 0 animações finitas residuais e 0 will-change de câmera. As 22 animações infinitas listadas são os loops visuais intencionais já presentes no catálogo de efeitos.
- Relatório de performance: workflow `52046490440`, artefato `metchess-visual-validation`.

A validação automatizada está concluída. A única validação não realizada é a inspeção em aparelho Android físico; os testes mobile foram feitos em emulação Pixel 5. A branch de produção `main` permanece intacta.
