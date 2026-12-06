package com.cunhac.xadreztutor;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Depois de reiniciar o celular (ou atualizar o app), religa o lembrete diário e os avisos se estavam ligados. */
public class AvisosBoot extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) {
            try { LembreteReceiver.agendar(c); } catch (Exception ignorada) { /* o app reagenda ao abrir */ }
            try { AvisosService.iniciar(c); } catch (Exception ignorada) { /* o app religa ao abrir */ }
        }
    }
}
