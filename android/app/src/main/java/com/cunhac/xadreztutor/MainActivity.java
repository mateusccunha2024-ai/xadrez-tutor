package com.cunhac.xadreztutor;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AtualizadorPlugin.class);
        registerPlugin(SistemaPlugin.class);
        registerPlugin(FalaPlugin.class);
        super.onCreate(savedInstanceState);
        // canal de avisos pronto desde a 1ª abertura: o push do Firebase usa o mesmo canal (pop-up + tela de bloqueio)
        try { AvisosService.canais(this); } catch (Exception ignorada) { /* segue */ }
        // Fonte grande do Android em tablet quebrava o layout: acompanha o ajuste do sistema, mas no máximo 115%.
        try {
            android.webkit.WebSettings ws = getBridge().getWebView().getSettings();
            if (ws.getTextZoom() > 115) ws.setTextZoom(115);
        } catch (Exception ignorada) { /* segue com o padrão */ }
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
