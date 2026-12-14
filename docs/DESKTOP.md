# Afazeres — versão para computador (desktop)

Pedido em 2026-12-06: Metchess para computador, liberado para baixar no GitHub (Releases), como o APK.
Lista separada da do celular; começa depois da Fase M.

- [ ] D1. Escolher o empacotador: **Electron** (Chromium igual em todo PC; Stockfish WASM e Maia ONNX funcionam sem ajuste; instalador ~100 MB) ou **Tauri** (instalador ~10 MB, usa o WebView2 do Windows; conferir se o Stockfish com threads funciona). Decidir com um protótipo rápido.
- [ ] D2. Pasta `desktop/` que embala o build do app (`npm run build`), sem duplicar código: as telas são as mesmas do celular.
- [ ] D3. Trocar o que é só do Android (Capacitor) por equivalentes de PC em `src/platform/`: notificações do sistema, salvar arquivos (fotos, backup, PGN), voz (TTS do sistema), compra (no PC não há Play Billing: moedas só ganhas jogando, ou compra pelo site depois).
- [ ] D4. Layout de tela grande: aproveitar o modo tablet (K1), janela redimensionável, atalhos de teclado (setas para navegar nos lances, F para virar o tabuleiro, Ctrl+Z para voltar lance contra o bot).
- [ ] D5. Login e progresso: mesma conta do celular (já existe), progresso sincronizado entre PC e celular.
- [ ] D6. Atualização automática no PC (verifica o GitHub Releases, como o C2 faz no Android).
- [ ] D7. CI no GitHub Actions: gerar o instalador do **Windows** (.exe) a cada versão e publicar no Releases junto do APK. Depois, se quiser: Linux (.AppImage) e macOS (.dmg).
- [ ] D8. Assinatura do instalador do Windows (sem assinatura o Windows mostra o aviso "editor desconhecido"; explicar no README como passar por ele até ter certificado).
- [ ] D9. README e página de download: link "Baixar para Windows" ao lado do APK.
- [ ] D10. Testar num PC real: instalar, jogar contra o Stockfish, Escola, online, áudio e desinstalar.

## Plano curto (2026-12-14)
Recomendação: **Electron**, pelo mesmo Chromium em todo PC (Stockfish e Maia já testados nele). Falta o protótipo para confirmar.

1. Protótipo (D1, D2): `desktop/main.cjs` abre o `dist/` por um protocolo próprio (`app://`), com `contextIsolation` e `sandbox` ligados, sem Node na página e com o mesmo CSP de `public/_headers`. Pronto quando uma partida contra o Stockfish e contra o Maia funciona.
2. Online (D5): incluir a origem do app no `ALLOWED_ORIGINS` do servidor.
3. Plataforma (D3, D4): só o que o protótipo mostrar quebrado (salvar arquivo, notificação, voz); esconder a compra de moedas.
4. Publicação (D7, D9): job `windows-latest` com `electron-builder` (instalador NSIS) anexando o `.exe` ao mesmo Release do APK.
5. Depois: atualização automática (D6), assinatura (D8) e teste num PC real (D10).

