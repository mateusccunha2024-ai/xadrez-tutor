package com.cunhac.xadreztutor;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;

/**
 * Reconhecimento de fala (pt-BR), preferindo o modo offline: jogar falando os lances e "pensar alto".
 * ouvir() pede RECORD_AUDIO em tempo de execução e devolve {texto, alternativas[]}.
 */
@CapacitorPlugin(
    name = "Fala",
    permissions = { @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microfone") }
)
public class FalaPlugin extends Plugin {

    private SpeechRecognizer rec;
    private PluginCall chamadaAtual;

    @PluginMethod
    public void disponivel(PluginCall call) {
        JSObject r = new JSObject();
        boolean ok = false;
        try { ok = SpeechRecognizer.isRecognitionAvailable(getContext()); } catch (Exception ignorada) { /* sem serviço */ }
        r.put("disponivel", ok);
        call.resolve(r);
    }

    /** {offline?: boolean, pistas?: string[]}: ouve uma frase e devolve o texto. */
    @PluginMethod
    public void ouvir(PluginCall call) {
        if (getPermissionState("microfone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microfone", call, "aposPermissao");
            return;
        }
        comecar(call);
    }

    @PermissionCallback
    private void aposPermissao(PluginCall call) {
        if (getPermissionState("microfone") == PermissionState.GRANTED) comecar(call);
        else call.reject("permissao");
    }

    @PluginMethod
    public void cancelar(PluginCall call) {
        final PluginCall pendente = chamadaAtual;
        chamadaAtual = null;
        if (getActivity() != null) {
            getActivity().runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    liberar();
                    if (pendente != null) pendente.reject("cancelado");
                }
            });
        }
        call.resolve();
    }

    private void comecar(final PluginCall call) {
        if (getActivity() == null) { call.reject("indisponivel"); return; }
        Boolean off = call.getBoolean("offline", true);
        final boolean offline = off == null || off;
        getActivity().runOnUiThread(new Runnable() {
            @Override
            public void run() {
                try {
                    if (!SpeechRecognizer.isRecognitionAvailable(getContext())) { call.reject("indisponivel"); return; }
                    liberar();
                    if (chamadaAtual != null) chamadaAtual.reject("cancelado");
                    chamadaAtual = call;
                    rec = SpeechRecognizer.createSpeechRecognizer(getContext());
                    rec.setRecognitionListener(new Ouvinte(call));
                    Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                    i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                    i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "pt-BR");
                    i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "pt-BR");
                    i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, offline);
                    i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
                    i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
                    rec.startListening(i);
                } catch (Exception e) {
                    chamadaAtual = null;
                    liberar();
                    call.reject("erro: " + e.getMessage());
                }
            }
        });
    }

    private void liberar() {
        if (rec != null) {
            try { rec.cancel(); } catch (Exception ignorada) { /* já parado */ }
            try { rec.destroy(); } catch (Exception ignorada) { /* já liberado */ }
            rec = null;
        }
    }

    @Override
    protected void handleOnDestroy() {
        liberar();
        super.handleOnDestroy();
    }

    private class Ouvinte implements RecognitionListener {
        private final PluginCall call;

        Ouvinte(PluginCall call) { this.call = call; }

        private void fim() {
            if (chamadaAtual == call) chamadaAtual = null;
            liberar();
        }

        @Override
        public void onResults(Bundle b) {
            ArrayList<String> lista = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            JSObject r = new JSObject();
            JSArray alt = new JSArray();
            if (lista != null) for (String s : lista) alt.put(s);
            r.put("texto", lista != null && !lista.isEmpty() ? lista.get(0) : "");
            r.put("alternativas", alt);
            fim();
            call.resolve(r);
        }

        @Override
        public void onError(int erro) {
            fim();
            if (erro == SpeechRecognizer.ERROR_NO_MATCH || erro == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) {
                JSObject r = new JSObject();
                r.put("texto", "");
                r.put("alternativas", new JSArray());
                call.resolve(r);
            } else if (erro == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                call.reject("permissao");
            } else if (erro == SpeechRecognizer.ERROR_NETWORK || erro == SpeechRecognizer.ERROR_NETWORK_TIMEOUT) {
                call.reject("sem-modelo-offline");
            } else {
                call.reject("erro " + erro);
            }
        }

        @Override public void onReadyForSpeech(Bundle b) { }
        @Override public void onBeginningOfSpeech() { }
        @Override public void onRmsChanged(float v) { }
        @Override public void onBufferReceived(byte[] buf) { }
        @Override public void onEndOfSpeech() { }
        @Override public void onPartialResults(Bundle b) { }
        @Override public void onEvent(int tipo, Bundle b) { }
    }
}
