package ci.yiri.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import ci.yiri.app.alarmes.YiriAlarmesPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Plugin propre à Yiri : les alarmes de « Ta journée » sur le téléphone.
        registerPlugin(YiriAlarmesPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
