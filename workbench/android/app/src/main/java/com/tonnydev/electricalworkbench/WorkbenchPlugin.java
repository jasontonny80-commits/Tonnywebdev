package com.tonnydev.electricalworkbench;

import android.content.pm.ActivityInfo;
import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Workbench")
public class WorkbenchPlugin extends Plugin {
    private String pendingUrl;
    private boolean initialIntentChecked;

    @Override
    protected void handleOnNewIntent(Intent intent) {
        Uri uri = intent.getData();
        if (Intent.ACTION_VIEW.equals(intent.getAction()) && isAuthCallback(uri)) {
            String url = uri.toString();
            if (!hasListeners("urlOpen")) {
                pendingUrl = url;
                return;
            }
            JSObject event = new JSObject();
            event.put("url", url);
            notifyListeners("urlOpen", event);
        }
    }

    @PluginMethod
    public void getPendingUrl(PluginCall call) {
        if (!initialIntentChecked) {
            initialIntentChecked = true;
            Intent intent = getActivity().getIntent();
            if (Intent.ACTION_VIEW.equals(intent.getAction()) && isAuthCallback(intent.getData())) {
                pendingUrl = intent.getData().toString();
            }
        }
        JSObject result = new JSObject();
        if (pendingUrl != null) {
            result.put("url", pendingUrl);
            pendingUrl = null;
        }
        call.resolve(result);
    }

    @PluginMethod
    public void lock(PluginCall call) {
        String orientation = call.getString("orientation");
        final int requestedOrientation;

        if ("landscape".equals(orientation)) {
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE;
        } else if ("portrait".equals(orientation)) {
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
        } else {
            call.reject("Orientation must be portrait or landscape.");
            return;
        }

        getActivity().runOnUiThread(() -> {
            getActivity().setRequestedOrientation(requestedOrientation);
            call.resolve(new JSObject());
        });
    }

    private boolean isAuthCallback(Uri uri) {
        return uri != null
            && "com.tonnydev.electricalworkbench".equals(uri.getScheme())
            && "auth-callback".equals(uri.getHost());
    }
}
