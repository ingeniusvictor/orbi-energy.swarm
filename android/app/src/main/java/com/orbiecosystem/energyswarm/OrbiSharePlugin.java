package com.orbiecosystem.energyswarm;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

/** ES-14F: opens the Android share sheet with the picture of a finished run.
 * The WebView has no share sheet or downloads of its own. The file stays in
 * the app cache and is only readable by the app the player picks. */
@CapacitorPlugin(name = "OrbiShare")
public class OrbiSharePlugin extends Plugin {
    private static final String FOLDER = "shared-runs";

    @PluginMethod
    public void shareImage(PluginCall call) {
        String data = call.getString("data");
        if (data == null || data.isEmpty()) {
            call.reject("Missing image data");
            return;
        }
        try {
            File folder = new File(getContext().getCacheDir(), FOLDER);
            if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("No cache folder");
            // One fixed name: a new picture replaces the previous one.
            File image = new File(folder, "orbi-energy-swarm.png");
            try (FileOutputStream output = new FileOutputStream(image)) {
                output.write(Base64.decode(data, Base64.DEFAULT));
            }
            Uri uri = FileProvider.getUriForFile(
                    getContext(), getContext().getPackageName() + ".fileprovider", image);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("image/png");
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
            send.setClipData(ClipData.newRawUri(null, uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(Intent.createChooser(send, null));
            call.resolve();
        } catch (IOException | IllegalArgumentException error) {
            call.reject("Could not share the image", error);
        }
    }
}
