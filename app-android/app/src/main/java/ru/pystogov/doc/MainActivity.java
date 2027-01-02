package ru.pystogov.doc;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.res.Configuration;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends Activity {

    private static final String SITE = "https://pystogov-doc.ru";
    private static final String HOST = "pystogov-doc.ru";
    private static final String VERSION_URL = SITE + "/app/version.json";
    private static final String PREFS = "app_prefs";
    private static final String KEY_VERSION = "installed_version";
    private static final String KEY_PENDING = "pending_download_id";
    private static final String KEY_PENDING_VERSION = "pending_version";

    private WebView web;
    private FrameLayout root;
    private View errorView;
    private View splashView;
    private View spinnerView;
    private TextView aboutBtn;
    private boolean dark;
    private boolean splashGone;

    private final BroadcastReceiver dlReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
            SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
            if (p.getLong(KEY_PENDING, -1) == id) {
                p.edit().putLong(KEY_PENDING, -1).apply();
                installApk(id, p.getInt(KEY_PENDING_VERSION, 0));
            }
        }
    };

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            init(savedInstanceState);
        } catch (Throwable t) {
            showFatal(t);
        }
    }

    private void init(Bundle savedInstanceState) {
        root = new FrameLayout(this);
        dark = isNightMode();

        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return handleUrl(url);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) showError();
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap favicon) {
                showSpinner();
                injectTheme();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                hideError();
                hideSpinner();
                hideSplash();
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        errorView = buildErrorView();
        errorView.setVisibility(View.GONE);
        root.addView(errorView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        spinnerView = buildSpinner();
        spinnerView.setVisibility(View.GONE);
        root.addView(spinnerView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        aboutBtn = buildAboutButton();
        aboutBtn.setVisibility(View.GONE);
        root.addView(aboutBtn, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.TOP | Gravity.END));
        int ab = (int) (14 * getResources().getDisplayMetrics().density);
        ((FrameLayout.LayoutParams) aboutBtn.getLayoutParams()).setMargins(0, ab, ab, 0);

        splashView = buildSplash();
        root.addView(splashView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        setContentView(root);
        applyTheme();

        IntentFilter dlFilter = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(dlReceiver, dlFilter, Context.RECEIVER_EXPORTED);
        } else {
            registerReceiver(dlReceiver, dlFilter);
        }

        web.loadUrl(SITE + "/");
        checkUpdate();
    }

    private void showFatal(Throwable t) {
        try {
            LinearLayout box = new LinearLayout(this);
            box.setOrientation(LinearLayout.VERTICAL);
            int pad = (int) (24 * getResources().getDisplayMetrics().density);
            box.setPadding(pad, pad, pad, pad);
            TextView tv = new TextView(this);
            tv.setText("Ошибка запуска:\n\n" + Log.getStackTraceString(t));
            tv.setTextSize(12);
            tv.setTextColor(Color.parseColor("#2D3748"));
            box.addView(tv);
            setContentView(box);
        } catch (Throwable ignored) {
        }
    }

    private boolean isNightMode() {
        int m = getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return m == Configuration.UI_MODE_NIGHT_YES;
    }

    private void applyTheme() {
        try {
            if (dark) {
                root.setBackgroundColor(Color.parseColor("#1A202C"));
                getWindow().setNavigationBarColor(Color.parseColor("#1A202C"));
            } else {
                root.setBackgroundColor(Color.parseColor("#F7FAFC"));
                getWindow().setNavigationBarColor(Color.parseColor("#F7FAFC"));
            }
            if (Build.VERSION.SDK_INT >= 21) {
                getWindow().setStatusBarColor(Color.parseColor(dark ? "#1A202C" : "#3182CE"));
            }
        } catch (Throwable ignored) {
        }
    }

    private View buildSplash() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(Color.parseColor(dark ? "#1A202C" : "#F7FAFC"));
        ImageView iv = new ImageView(this);
        int side = (int) (120 * getResources().getDisplayMetrics().density);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(side, side);
        iv.setImageResource(getResources().getIdentifier("logo", "drawable", getPackageName()));
        iv.setScaleType(ImageView.ScaleType.FIT_CENTER);
        box.addView(iv, lp);
        return box;
    }

    private void hideSplash() {
        if (splashGone || splashView == null) return;
        splashGone = true;
        splashView.animate().alpha(0f).setDuration(280).withEndAction(() -> {
            splashView.setVisibility(View.GONE);
            if (aboutBtn != null) aboutBtn.setVisibility(View.VISIBLE);
        }).start();
    }

    private View buildSpinner() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(Color.parseColor(dark ? "#991A202C" : "#B3FFFFFF"));
        ProgressBar pb = new ProgressBar(this);
        box.addView(pb, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return box;
    }

    private void showSpinner() {
        if (spinnerView != null && !splashGone) return;
        if (spinnerView != null) spinnerView.setVisibility(View.VISIBLE);
    }

    private void hideSpinner() {
        if (spinnerView != null) spinnerView.setVisibility(View.GONE);
    }

    private TextView buildAboutButton() {
        TextView tv = new TextView(this);
        tv.setText("\u2139");
        tv.setTextSize(20);
        tv.setTextColor(Color.WHITE);
        GradientDrawable g = new GradientDrawable();
        g.setShape(GradientDrawable.OVAL);
        g.setColor(Color.parseColor("#3182CE"));
        tv.setBackground(g);
        int pad = (int) (8 * getResources().getDisplayMetrics().density);
        tv.setPadding(pad, pad, pad, pad);
        tv.setContentDescription("О приложении");
        tv.setOnClickListener(v -> showAbout());
        return tv;
    }

    private void showAbout() {
        SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
        int v = p.getInt(KEY_VERSION, 0);
        new AlertDialog.Builder(this)
                .setTitle("О приложении")
                .setMessage("Эндокринолог Пыстогов А.С.\nСборка: " + v
                        + "\nСайт: pystogov-doc.ru")
                .setPositiveButton("Проверить обновления", (d, w) -> checkUpdate(true))
                .setNegativeButton("Сайт в браузере", (d, w) -> {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(SITE + "/")));
                    } catch (Exception ignored) {
                    }
                })
                .setNeutralButton("Закрыть", null)
                .show();
    }

    private void injectTheme() {
        try {
            String want = dark ? "dark" : "light";
            String js = "(function(){try{var t=null;try{t=localStorage.getItem('theme');}catch(e){}"
                    + "if(!t){localStorage.setItem('theme','" + want + "');t='" + want + "';}"
                    + "document.documentElement.setAttribute('data-theme',t);}}catch(e){}})()";
            web.evaluateJavascript(js, null);
        } catch (Throwable ignored) {
        }
    }

    private boolean handleUrl(String url) {
        Uri u = Uri.parse(url);
        String scheme = u.getScheme();
        if (scheme == null) return false;
        if (scheme.equals("http") || scheme.equals("https")) {
            String host = u.getHost();
            if (host != null && host.equals(HOST)) return false;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (Exception ignored) {
        }
        return true;
    }

    private View buildErrorView() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(Color.WHITE);
        int pad = (int) (24 * getResources().getDisplayMetrics().density);
        box.setPadding(pad, pad, pad, pad);

        TextView title = new TextView(this);
        title.setText("Нет подключения к интернету");
        title.setTextSize(18);
        title.setTextColor(Color.parseColor("#2D3748"));
        title.setGravity(Gravity.CENTER);
        box.addView(title);

        TextView msg = new TextView(this);
        msg.setText("Проверьте связь и попробуйте ещё раз.");
        msg.setTextSize(14);
        msg.setTextColor(Color.parseColor("#4A5568"));
        msg.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.setMargins(0, pad, 0, pad);
        box.addView(msg, lp);

        Button retry = new Button(this);
        retry.setText("Повторить");
        retry.setOnClickListener(v -> {
            hideError();
            web.reload();
        });
        LinearLayout.LayoutParams bp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        box.addView(retry, bp);
        return box;
    }

    private void showError() {
        if (errorView != null) errorView.setVisibility(View.VISIBLE);
    }

    private void hideError() {
        if (errorView != null) errorView.setVisibility(View.GONE);
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        try {
            unregisterReceiver(dlReceiver);
        } catch (Exception ignored) {
        }
        if (web != null) web.destroy();
        super.onDestroy();
    }

    private void checkUpdate() {
        checkUpdate(false);
    }

    private void checkUpdate(final boolean force) {
        new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(VERSION_URL).openConnection();
                c.setConnectTimeout(5000);
                c.setReadTimeout(5000);
                if (c.getResponseCode() != 200) return;
                StringBuilder sb = new StringBuilder();
                InputStream is = c.getInputStream();
                byte[] buf = new byte[4096];
                int n;
                while ((n = is.read(buf)) > 0) sb.append(new String(buf, 0, n, "UTF-8"));
                is.close();
                JSONObject o = new JSONObject(sb.toString());
                final int latest = o.optInt("version", 0);
                if (latest <= 0) return;
                SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
                int installed = p.getInt(KEY_VERSION, 0);
                if (latest > installed) {
                    new Handler(Looper.getMainLooper()).post(() -> offerUpdate(latest));
                } else if (force) {
                    new Handler(Looper.getMainLooper()).post(() ->
                            new AlertDialog.Builder(this)
                                    .setTitle("Обновления")
                                    .setMessage("У вас установлена последняя версия (" + installed + ")")
                                    .setPositiveButton("OK", null)
                                    .show());
                }
            } catch (Exception ignored) {
            }
        }).start();
    }

    private void offerUpdate(final int version) {
        SharedPreferences p = getSharedPreferences(PREFS, MODE_PRIVATE);
        int installed = p.getInt(KEY_VERSION, 0);
        if (version <= installed) return;
        int pend = p.getInt(KEY_PENDING_VERSION, 0);
        if (pend == version) return;
        p.edit().putInt(KEY_PENDING_VERSION, version).apply();
        new AlertDialog.Builder(this)
                .setTitle("Доступно обновление")
                .setMessage("Обновить приложение до версии " + version + "?")
                .setPositiveButton("Обновить", (d, w) -> startDownload(version))
                .setNegativeButton("Позже", null)
                .show();
    }

    private void startDownload(final int version) {
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            try {
                startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + getPackageName())));
            } catch (Exception e) {
                startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES));
            }
            Toast.makeText(this, "Разрешите установку в открывшихся настройках и повторите", Toast.LENGTH_LONG).show();
            return;
        }
        try {
            DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
            DownloadManager.Request rq = new DownloadManager.Request(Uri.parse(SITE + "/app/pystogov-doc.apk"));
            rq.setTitle("Пыстогов — обновление");
            rq.setDescription("Обновление приложения до версии " + version);
            rq.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            rq.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, "pystogov-doc.apk");
            long id = dm.enqueue(rq);
            getSharedPreferences(PREFS, MODE_PRIVATE)
                    .edit().putLong(KEY_PENDING, id).apply();
        } catch (Exception e) {
            Toast.makeText(this, "Не удалось начать загрузку: " + e.getMessage(), Toast.LENGTH_LONG).show();
        }
    }

    private void installApk(long id, final int version) {
        try {
            DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
            Uri uri = dm.getUriForDownloadedFile(id);
            if (uri == null) return;
            Cursor c = dm.query(new DownloadManager.Query().setFilterById(id));
            if (c != null) {
                c.moveToFirst();
                int status = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                c.close();
                if (status != DownloadManager.STATUS_SUCCESSFUL) return;
            }
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(uri, "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
            if (version > 0) {
                getSharedPreferences(PREFS, MODE_PRIVATE)
                        .edit().putInt(KEY_VERSION, version).apply();
            }
        } catch (Exception e) {
            Toast.makeText(this, "Установка: " + e.getMessage(), Toast.LENGTH_LONG).show();
        }
    }
}
