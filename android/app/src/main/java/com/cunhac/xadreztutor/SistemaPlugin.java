package com.cunhac.xadreztutor;

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * Permissão de notificações do próprio app (não depende do Firebase):
 * consulta se estão ligadas, mostra o pedido do Android (13+) e abre os ajustes de notificação do app.
 */
@CapacitorPlugin(
    name = "Sistema",
    permissions = { @Permission(strings = { "android.permission.POST_NOTIFICATIONS" }, alias = "notificacoes") }
)
public class SistemaPlugin extends Plugin {

    private JSObject estado() {
        JSObject r = new JSObject();
        r.put("ligadas", NotificationManagerCompat.from(getContext()).areNotificationsEnabled());
        r.put("permissao", Build.VERSION.SDK_INT >= 33 ? getPermissionState("notificacoes").toString() : "granted");
        return r;
    }

    @PluginMethod
    public void estadoNotificacoes(PluginCall call) {
        call.resolve(estado());
    }

    /** Mostra o pedido do Android; se já foi negado de vez, o Android não mostra e o app abre os ajustes. */
    @PluginMethod
    public void pedirNotificacoes(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notificacoes") != PermissionState.GRANTED) {
            requestPermissionForAlias("notificacoes", call, "aposPedido");
            return;
        }
        call.resolve(estado());
    }

    @PermissionCallback
    private void aposPedido(PluginCall call) {
        call.resolve(estado());
    }

    @PluginMethod
    public void abrirAjustesNotificacoes(PluginCall call) {
        String pkg = getContext().getPackageName();
        Intent i;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            i.putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
        } else {
            i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
        } catch (Exception e) {
            Intent j = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
            j.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(j);
        }
        call.resolve();
    }
}
