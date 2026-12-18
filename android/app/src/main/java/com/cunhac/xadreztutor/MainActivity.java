package com.cunhac.xadreztutor;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AtualizadorPlugin.class);
        registerPlugin(SistemaPlugin.class);
        registerPlugin(FalaPlugin.class);
        registerPlugin(AtualizacaoWebPlugin.class);
        // escolhe a versão web (a do APK ou uma baixada depois) antes do Capacitor abrir
        AtualizacaoWebPlugin.aoAbrir(this);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // canal de avisos pronto desde a 1ª abertura: o push do Firebase usa o mesmo canal (pop-up + tela de bloqueio)
        try { AvisosService.canais(this); } catch (Exception ignorada) { /* segue */ }
        // Fonte do sistema: o WebView não aumenta o texto sozinho (textZoom 100); o app lê a escala
        // (SistemaPlugin.escalaFonte) e aplica em rem, para o layout crescer junto em vez de espremer.
        try { getBridge().getWebView().getSettings().setTextZoom(100); } catch (Exception ignorada) { /* segue com o padrão */ }
    }

    @Override
    public void onResume() {
        super.onResume();
        AvisosService.primeiroPlano = true;
    }

    @Override
    public void onPause() {
        AvisosService.primeiroPlano = false;
        super.onPause();
    }
}
