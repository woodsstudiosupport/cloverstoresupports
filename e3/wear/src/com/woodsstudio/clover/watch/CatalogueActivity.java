package com.woodsstudio.clover.watch;

import android.animation.ArgbEvaluator;
import android.app.Activity;
import android.content.SharedPreferences;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.net.Uri;
import android.widget.Toast;

import androidx.wear.remote.interactions.RemoteActivityHelper;
import com.google.android.gms.wearable.CapabilityClient;
import com.google.android.gms.wearable.Node;
import com.google.android.gms.wearable.Wearable;
import android.graphics.Color;
import android.os.Bundle;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class CatalogueActivity extends Activity {
    private static final String FEED = "https://raw.githubusercontent.com/woodsstudiosupport/"
            + "cloverstoresupports/main/e3/content/materials2/wear.json";
    private int accent = 0xffb5e2ff;
    private int surface = 0xff334a69;
    private String headline = "Clover Store";
    private final ArgbEvaluator colors = new ArgbEvaluator();
    private static final int MAX_BYTES = 4 * 1024 * 1024;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private List<Listing> listings = new ArrayList<>();
    private SharedPreferences prefs;
    private LinearLayout content;
    private LinearLayout results;
    private TextView statusView;
    private TextView headlineView;
    private ScrollView screen;
    private TextView sunsetView;
    private String sunsetMessage = "";
    private Button refreshButton;
    private boolean refreshing;
    private String query = "";
    private String status = "Bundled catalogue";
    private Listing detail;
    private boolean browsing;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("catalogue", MODE_PRIVATE);
        try {
            applySnapshot(parse(prefs.getString("materials2-snapshot", "")));
            status = "Saved catalogue";
        } catch (JSONException noCache) {
            try (InputStream bundled = getAssets().open("catalogue-snapshot.json")) {
                applySnapshot(parse(read(bundled)));
            } catch (IOException | JSONException invalidBundle) {
                status = "Catalogue unavailable";
            }
        }
        showHome();
        refresh();
    }

    private void showHome() {
        detail = null;
        browsing = false;
        createScreen();
        headlineView = addText(content, headline, 25, accent);
        statusView = addText(content, homeStatus(), 12, Color.LTGRAY);
        Button browse = action("Browse apps", this::showCatalogue);
        browse.setTextColor(0xff132333);
        browse.setBackground(glassButton(true));
        refreshButton = action("Refresh catalogue", this::refresh);
        refreshButton.setEnabled(!refreshing);
        sunsetView = addText(content, sunsetMessage, 14, Color.WHITE);
        updateSunset();
    }

    private String homeStatus() {
        return listings.size() + (listings.size() == 1 ? " app" : " apps") + " · " + status;
    }

    private void showCatalogue() {
        detail = null;
        browsing = true;
        createScreen();
        addText(content, "Browse apps", 22, accent);
        EditText search = new EditText(this);
        search.setSingleLine(true);
        search.setTextSize(14);
        search.setHint("Find an app");
        search.setText(query);
        content.addView(search);
        search.addTextChangedListener(new TextWatcher() {
            @Override public void beforeTextChanged(CharSequence text, int start, int count, int after) {}
            @Override public void onTextChanged(CharSequence text, int start, int before, int count) {
                query = text.toString();
                showResults();
            }
            @Override public void afterTextChanged(Editable text) {}
        });
        results = new LinearLayout(this);
        results.setOrientation(LinearLayout.VERTICAL);
        content.addView(results);
        showResults();
    }

    private void showResults() {
        results.removeAllViews();
        String filter = query.trim().toLowerCase(Locale.ROOT);
        for (Listing listing : listings) {
            if (!(listing.name + " " + listing.developer).toLowerCase(Locale.ROOT).contains(filter)) continue;
            Button row = button(listing.name, () -> showDetail(listing));
            row.setAllCaps(false);
            results.addView(row);
        }
        if (results.getChildCount() == 0) {
            addText(results, "No matching apps", 14, Color.LTGRAY);
        }
    }

    private void showDetail(Listing listing) {
        detail = listing;
        createScreen();
        addText(content, listing.name, 22, accent);
        if (!listing.developer.isEmpty()) addText(content, listing.developer, 13, Color.LTGRAY);
        Button open = action("Open on Phone", () -> openOnPhone(listing.id));
        open.setTextColor(0xff132333);
        open.setBackground(glassButton(true));
    }

    private void openOnPhone(String id) {
        Wearable.getCapabilityClient(this)
                .getCapability("clover_phone_listing_v1", CapabilityClient.FILTER_REACHABLE)
                .addOnSuccessListener(this, capability -> {
                    Node phone = null;
                    for (Node node : capability.getNodes()) {
                        if (phone == null || node.isNearby()) phone = node;
                        if (node.isNearby()) break;
                    }
                    if (phone == null) {
                        showHandoffStatus("Install or update Clover Store on your paired phone.");
                        return;
                    }
                    Uri uri = new Uri.Builder().scheme("cloverstore").authority("listing")
                            .appendPath(id).build();
                    Intent intent = new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE);
                    RemoteActivityHelper remote = new RemoteActivityHelper(this, getMainExecutor());
                    var result = remote.startRemoteActivity(intent, phone.getId());
                    result.addListener(() -> {
                        if (isDestroyed()) return;
                        try {
                            result.get();
                        } catch (InterruptedException error) {
                            Thread.currentThread().interrupt();
                        } catch (java.util.concurrent.ExecutionException | java.util.concurrent.CancellationException error) {
                            showHandoffStatus("Couldn’t open Clover Store on your phone.");
                        }
                    }, getMainExecutor());
                })
                .addOnFailureListener(this, error -> showHandoffStatus("Connect to your paired Android phone and try again."));
    }

    private void showHandoffStatus(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    private void createScreen() {
        ScrollView scroll = new ScrollView(this);
        screen = scroll;
        scroll.setBackground(glassBackdrop());
        scroll.setClipToPadding(false);
        scroll.setVerticalScrollBarEnabled(false);
        content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        int width = getResources().getDisplayMetrics().widthPixels;
        boolean round = getResources().getConfiguration().isScreenRound();
        content.setPadding(round ? width / 7 : dp(12), round ? dp(28) : dp(12),
                round ? width / 7 : dp(12), round ? dp(34) : dp(12));
        content.setFocusableInTouchMode(true);
        scroll.addView(content, new ScrollView.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT));
        setContentView(scroll);
        content.requestFocus();
    }

    private TextView addText(LinearLayout parent, String value, int size, int color) {
        TextView text = new TextView(this);
        text.setText(value);
        text.setTextSize(size);
        if (size >= 20) text.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        text.setTextColor(color);
        text.setPadding(dp(4), dp(4), dp(4), dp(6));
        parent.addView(text);
        return text;
    }

    private Button button(String label, Runnable click) {
        Button button = new Button(this);
        button.setText(label);
        button.setTextSize(13);
        button.setTextColor(0xfff4f8ff);
        button.setAllCaps(false);
        button.setMinHeight(dp(48));
        button.setBackground(glassButton(false));
        LinearLayout.LayoutParams row = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        row.setMargins(0, dp(3), 0, dp(3));
        button.setLayoutParams(row);
        button.setOnClickListener(view -> click.run());
        return button;
    }

    private GradientDrawable glassBackdrop() {
        return new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{
                mix(0xff101721, surface, .38f), 0xff101721
        });
    }

    private RippleDrawable glassButton(boolean primary) {
        int base = primary ? accent : mix(0xff202e40, surface, .35f);
        GradientDrawable glass = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
                new int[]{mix(base, Color.WHITE, primary ? .30f : .15f), base});
        glass.setCornerRadius(dp(16));
        glass.setStroke(dp(1), mix(base, Color.WHITE, .22f));
        return new RippleDrawable(ColorStateList.valueOf(0x30ffffff), glass, null);
    }

    private int mix(int from, int to, float amount) {
        return (int) colors.evaluate(amount, from, to);
    }

    private Button action(String label, Runnable click) {
        Button button = button(label, click);
        content.addView(button);
        return button;
    }

    private int dp(int value) {
        return Math.round(getResources().getDisplayMetrics().density * value);
    }

    private void refresh() {
        if (refreshing) return;
        refreshing = true;
        updateStatus("Refreshing…");
        worker.execute(() -> {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(FEED).openConnection();
                connection.setConnectTimeout(8000);
                connection.setReadTimeout(8000);
                connection.setInstanceFollowRedirects(false);
                if (connection.getResponseCode() != 200) throw new IOException("Catalogue request failed");
                String raw;
                try (InputStream stream = connection.getInputStream()) {
                    raw = read(stream);
                }
                Snapshot next = parse(raw);
                runOnUiThread(() -> {
                    if (isDestroyed()) return;
                    prefs.edit().putString("materials2-snapshot", raw).apply();
                    applySnapshot(next);
                    refreshing = false;
                    updateStatus("Catalogue up to date");
                    if (detail == null && browsing) showResults();
                    else if (detail == null) {
                        headlineView.setText(headline);
                        headlineView.setTextColor(accent);
                        screen.setBackground(glassBackdrop());
                        updateSunset();
                    }
                });
            } catch (IOException | JSONException error) {
                runOnUiThread(() -> {
                    if (isDestroyed()) return;
                    refreshing = false;
                    updateStatus(listings.isEmpty() ? "Catalogue unavailable" : "Offline · Saved catalogue");
                });
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    private void updateStatus(String message) {
        status = message;
        if (detail == null && !browsing) {
            statusView.setText(homeStatus());
            refreshButton.setEnabled(!refreshing);
        }
    }

    private static String read(InputStream stream) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        for (int count; (count = stream.read(buffer)) != -1;) {
            if (output.size() + count > MAX_BYTES) throw new IOException("Catalogue too large");
            output.write(buffer, 0, count);
        }
        return new String(output.toByteArray(), StandardCharsets.UTF_8);
    }

    private void applySnapshot(Snapshot snapshot) {
        listings = snapshot.listings();
        sunsetMessage = snapshot.sunsetMessage();
        headline = snapshot.headline();
        accent = snapshot.accent();
        surface = snapshot.surface();
    }

    private void updateSunset() {
        sunsetView.setText(sunsetMessage);
        sunsetView.setVisibility(sunsetMessage.isEmpty() ? android.view.View.GONE : android.view.View.VISIBLE);
    }

    private record Snapshot(List<Listing> listings, String sunsetMessage, String headline, int accent, int surface) {}

    private static Snapshot parse(String raw) throws JSONException {
        JSONObject snapshot = new JSONObject(raw);
        if (snapshot.getInt("schemaVersion") != 1) throw new JSONException("Unsupported catalogue");
        JSONObject data = snapshot.getJSONObject("data");
        JSONObject front = data.getJSONObject("materials");
        String headline = front.getString("headline");
        String accent = front.getString("accent");
        String surface = front.getString("surface");
        if (!"wear".equals(front.optString("platform")) || headline.isEmpty() || headline.length() > 80
                || !accent.matches("#[a-fA-F0-9]{6}") || !surface.matches("#[a-fA-F0-9]{6}")) {
            throw new JSONException("Invalid Materials 2 watch front");
        }
        JSONArray registry = data.getJSONArray("registry");
        List<Listing> rows = new ArrayList<>();
        Set<String> ids = new HashSet<>();
        for (int i = 0; i < registry.length(); i++) {
            JSONObject row = registry.getJSONObject(i);
            String id = row.getString("id");
            String name = row.getString("name");
            if (id.trim().isEmpty() || name.trim().isEmpty() || !ids.add(id)) throw new JSONException("Invalid app listing");
            rows.add(new Listing(id, name, row.optString("developer", "")));
        }
        JSONArray announcements = data.optJSONArray("announcements");
        if (announcements != null) {
            for (int i = 0; i < announcements.length(); i++) {
                JSONObject notice = announcements.optJSONObject(i);
                if (notice != null && "clover-store-windows-sunset".equals(notice.optString("id"))) {
                    return new Snapshot(rows, notice.optString("body", ""), headline, Color.parseColor(accent), Color.parseColor(surface));
                }
            }
        }
        return new Snapshot(rows, "", headline, Color.parseColor(accent), Color.parseColor(surface));
    }

    @Override public void onBackPressed() {
        if (detail != null) showCatalogue();
        else if (browsing) showHome();
        else super.onBackPressed();
    }

    @Override protected void onDestroy() {
        worker.shutdownNow();
        super.onDestroy();
    }

    private static final class Listing {
        final String id, name, developer;

        Listing(String id, String name, String developer) {
            this.id = id;
            this.name = name;
            this.developer = developer;
        }
    }
}
