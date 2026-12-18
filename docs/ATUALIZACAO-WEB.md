# Atualização sem APK novo

Mudanças na parte web do Metchess (telas, regras, textos, preços na loja, bots, lições, sons) chegam no app Android sem instalar outro APK.

## Como funciona
1. **CI** (`build-apk.yml`, push na `main`):
   - calcula o **id nativo** (`node scripts/atualizacao-web.mjs nativo`): hash dos arquivos do `android/` no git, do `capacitor.config.json`, das versões dos plugins nativos e do Firebase ligado ou não;
   - depois do `cap sync`, grava `live.txt` na pasta web do APK (`android/app/src/main/assets/public`): build, canal, id nativo e `sha256 tamanho caminho` de cada arquivo;
   - assina o `live.txt` com a chave do APK (`KEYSTORE_B64`), gerando `live.sig`, e põe a chave pública, o endereço e o canal dentro do APK (`BuildConfig`);
   - publica a pasta na Cloudflare Pages, projeto `metchess`, ramo `app-github` (APK do GitHub) e `app-play` (pacote da Play), e confere que o endereço já entrega o manifesto novo;
   - só então grava o id nativo no `update.json` do release.
2. **App** (`PacoteWeb.java` + `AtualizacaoWebPlugin.java`):
   - ao procurar atualização, baixa `live.txt` e `live.sig`, confere a assinatura, o canal, o id nativo e se a versão é mais nova;
   - monta a versão nova em `files/web/<build>`: copia do aparelho os arquivos com o mesmo sha256 e baixa só os outros, conferindo cada um;
   - na próxima abertura, o Capacitor passa a servir essa pasta. Se o JS não chamar `pronto` (3 s depois de abrir), a abertura seguinte volta para a versão anterior e bloqueia essa;
   - APK novo instalado apaga as versões baixadas.
3. **Aviso de APK** (`hasNewerApk`): só aparece se o id nativo do `update.json` for diferente do id deste APK.

## O que ainda precisa de APK
Qualquer mudança em `android/`, `capacitor.config.json`, plugins do Capacitor/Cordova (versão nova também) ou Firebase. O CI percebe sozinho pelo id nativo.

## Requisitos
- Secrets `KEYSTORE_B64`/`KEYSTORE_PASSWORD` (sem eles o APK sai sem atualização web) e `CLOUDFLARE_API_TOKEN` com permissão de Pages (o mesmo do site).
- A primeira versão com isso precisa ser instalada como APK uma vez.

## Play Store
Permitido: o código baixado roda dentro do WebView (exceção da política "Device and Network Abuse" para JavaScript em WebView). As compras continuam pela cobrança da Play.
