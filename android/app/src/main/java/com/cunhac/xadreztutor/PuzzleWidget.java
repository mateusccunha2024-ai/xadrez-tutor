package com.cunhac.xadreztutor;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.widget.RemoteViews;

/**
 * Widget "Puzzle do dia": desenha o tabuleiro num Bitmap (glifos Unicode) e abre o app no puzzle ao tocar.
 * O app grava a posição pelo SistemaPlugin (salvarPuzzleDoDia) e pede a atualização.
 */
public class PuzzleWidget extends AppWidgetProvider {
    static final String PREFS = "xt_widget";
    private static final int TAM = 480;

    @Override
    public void onUpdate(Context c, AppWidgetManager am, int[] ids) {
        for (int id : ids) atualizar(c, am, id);
    }

    /** Guarda a posição do dia e redesenha todos os widgets. */
    static void gravar(Context c, String fen, String titulo, String rota) {
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString("fen", fen == null ? "" : fen)
            .putString("titulo", titulo == null ? "" : titulo)
            .putString("rota", rota == null ? "" : rota)
            .apply();
        atualizarTodos(c);
    }

    static void atualizarTodos(Context c) {
        try {
            AppWidgetManager am = AppWidgetManager.getInstance(c);
            int[] ids = am.getAppWidgetIds(new ComponentName(c, PuzzleWidget.class));
            for (int id : ids) atualizar(c, am, id);
        } catch (Exception ignorada) { /* sem widget na tela */ }
    }

    private static void atualizar(Context c, AppWidgetManager am, int id) {
        SharedPreferences p = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String fen = p.getString("fen", "");
        String rota = p.getString("rota", "#/train?aba=puzzles");
        RemoteViews rv = new RemoteViews(c.getPackageName(), R.layout.widget_puzzle);
        boolean temPuzzle = fen != null && fen.split(" ").length >= 2;
        if (temPuzzle) {
            try {
                rv.setImageViewBitmap(R.id.widget_tabuleiro, desenhar(fen));
                boolean brancas = "w".equals(fen.split(" ")[1]);
                rv.setTextViewText(R.id.widget_texto, brancas ? "Brancas jogam" : "Pretas jogam");
            } catch (Exception e) {
                temPuzzle = false;
            }
        }
        if (!temPuzzle) {
            rv.setImageViewResource(R.id.widget_tabuleiro, R.drawable.widget_preview);
            rv.setTextViewText(R.id.widget_texto, "Abra o app para ver o puzzle de hoje");
        }
        Intent i = new Intent(c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        i.putExtra("xt_rota", rota == null || rota.isEmpty() ? "#/train?aba=puzzles" : rota);
        PendingIntent pi = PendingIntent.getActivity(c, 4202, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(R.id.widget_raiz, pi);
        am.updateAppWidget(id, rv);
    }

    /** Desenha a posição (primeiro campo da FEN) do ponto de vista de quem joga. */
    static Bitmap desenhar(String fen) {
        String[] partes = fen.split(" ");
        boolean inverter = "b".equals(partes[1]);
        char[][] t = new char[8][8];
        String[] linhas = partes[0].split("/");
        for (int r = 0; r < 8 && r < linhas.length; r++) {
            int col = 0;
            for (char ch : linhas[r].toCharArray()) {
                if (ch >= '1' && ch <= '8') col += ch - '0';
                else if (col < 8) t[r][col++] = ch;
            }
        }
        Bitmap bmp = Bitmap.createBitmap(TAM, TAM, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(bmp);
        int casa = TAM / 8;
        Paint fundo = new Paint();
        Paint peca = new Paint(Paint.ANTI_ALIAS_FLAG);
        peca.setTextAlign(Paint.Align.CENTER);
        peca.setTextSize(casa * 0.82f);
        Paint contorno = new Paint(Paint.ANTI_ALIAS_FLAG);
        contorno.setTextAlign(Paint.Align.CENTER);
        contorno.setTextSize(casa * 0.82f);
        contorno.setStyle(Paint.Style.STROKE);
        contorno.setStrokeWidth(casa * 0.06f);
        Rect lim = new Rect();
        for (int r = 0; r < 8; r++) {
            for (int col = 0; col < 8; col++) {
                int rr = inverter ? 7 - r : r;
                int cc = inverter ? 7 - col : col;
                fundo.setColor(((r + col) % 2 == 0) ? Color.rgb(0xEE, 0xEE, 0xD2) : Color.rgb(0x76, 0x96, 0x56));
                cv.drawRect(col * casa, r * casa, (col + 1) * casa, (r + 1) * casa, fundo);
                char ch = t[rr][cc];
                if (ch == 0) continue;
                String g = glifo(Character.toLowerCase(ch));
                boolean branca = Character.isUpperCase(ch);
                peca.getTextBounds(g, 0, g.length(), lim);
                float x = col * casa + casa / 2f;
                float y = r * casa + casa / 2f - lim.exactCenterY();
                contorno.setColor(branca ? Color.rgb(0x22, 0x22, 0x22) : Color.rgb(0xEE, 0xEE, 0xEE));
                peca.setColor(branca ? Color.WHITE : Color.rgb(0x1A, 0x1A, 0x1A));
                cv.drawText(g, x, y, contorno);
                cv.drawText(g, x, y, peca);
            }
        }
        return bmp;
    }

    /** Glifos sólidos (U+265A..265F) + seletor de texto, para não virar emoji. */
    private static String glifo(char p) {
        String s;
        switch (p) {
            case 'k': s = "♚"; break;
            case 'q': s = "♛"; break;
            case 'r': s = "♜"; break;
            case 'b': s = "♝"; break;
            case 'n': s = "♞"; break;
            default: s = "♟"; break;
        }
        return s + "︎";
    }
}
