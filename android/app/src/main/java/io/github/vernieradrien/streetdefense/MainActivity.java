package io.github.vernieradrien.streetdefense;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // D'abord l'écran de lancement, qui passe ensuite au thème sans barre de titre.
        SplashScreen.installSplashScreen(this);
        super.onCreate(savedInstanceState);
        // Plein écran jusqu'aux bords (imposé depuis Android 15) : la page tient
        // compte des barres du système avec les variables --safe-area-inset-*.
        EdgeToEdge.enable(this);
    }

    /** Une fenêtre du système passe devant le jeu (volet, consentement) : il se met en pause. */
    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (!hasFocus && getBridge() != null) getBridge().triggerWindowJSEvent("gamecovered");
    }
}
