package com.cunhac.xadreztutor;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AtualizadorPlugin.class);
        registerPlugin(SistemaPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
