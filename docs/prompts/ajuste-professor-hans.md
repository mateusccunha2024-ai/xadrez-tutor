# Prompt de engenharia — alinhamento dos acessórios e escala do Professor Hans

## Objetivo
Corrigir o encaixe visual dos acessórios do Professor Hans e aumentar a presença do personagem nas áreas de ensino, usando a proporção visual dos professores do Chess.com como referência de ocupação da tela.

## Restrições obrigatórias
- Não redesenhar, retocar, substituir ou alterar a identidade visual, rosto, roupa, expressões, cores ou silhueta-base do Professor Hans.
- Não mudar IDs de acessórios, slots, inventário, desbloqueios, persistência ou regras de equipar.
- Não distorcer o personagem: largura e altura devem permanecer iguais (escala uniforme).
- Manter o comportamento responsivo, acessibilidade, animações existentes e suporte a redução de movimento.
- Não copiar assets do Chess.com; usar apenas a proporção/ocupação como referência de UX.

## Diagnóstico e correção
- Auditar a pilha DOM/SVG de HansSvg e MascotAcessorios.
- Garantir que cada SVG de acessório seja uma camada sobreposta, absoluta e de exatamente 100% × 100% do quadro 256×256 do Hans, sem participar do fluxo do documento.
- Preservar viewBox, transformações por slot e ordem das camadas (efeito, moldura, pescoço, cabeça/rosto).
- Evitar tamanhos intrínsecos padrão de SVG (300×150), deslocamentos, escalas não uniformes e clipping acidental.
- Verificar óculos, chapéus, acessórios de pescoço, molduras e efeitos em todas as expressões do Hans.
- Ajustar somente a escala de exibição do mascote principal nas áreas de professor; miniaturas, vitrines, perfil e demais tamanhos pequenos devem permanecer inalterados.
- Aumentar o tamanho de forma uniforme e responsiva, com limite para telas estreitas e grandes; preservar espaço para texto e controles.

## Validação exigida
- Executar testes existentes e adicionar teste de regressão para a camada SVG absoluta.
- Rodar lint, typecheck e build disponíveis no projeto.
- Se houver navegador/E2E disponível, verificar visualmente mobile e desktop, com e sem acessórios e em estados neutro, falando, pensando e comemorando.
- Não afirmar validação visual se não houver screenshot/render real.
- Entregar resumo dos arquivos alterados, causa-raiz, comandos executados e resultados reais.
