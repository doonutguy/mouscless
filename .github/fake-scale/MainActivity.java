package com.example.fakescale;

import android.app.Activity;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.InsertRecordsResponse;
import android.health.connect.datatypes.Metadata;
import android.health.connect.datatypes.WeightRecord;
import android.health.connect.datatypes.units.Mass;
import android.os.Bundle;
import android.os.OutcomeReceiver;
import android.widget.TextView;
import java.time.Instant;
import java.util.List;

/** Puts one weigh-in of 82.4 kg in Health Connect, the way a scale's app does. */
public class MainActivity extends Activity {
  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    TextView text = new TextView(this);
    text.setPadding(80, 400, 80, 80);
    setContentView(text);
    WeightRecord weight =
        new WeightRecord.Builder(new Metadata.Builder().build(), Instant.now(), Mass.fromGrams(82400)).build();
    getSystemService(HealthConnectManager.class)
        .insertRecords(
            List.of(weight),
            getMainExecutor(),
            new OutcomeReceiver<InsertRecordsResponse, HealthConnectException>() {
              @Override
              public void onResult(InsertRecordsResponse response) {
                text.setText("Weigh-in saved");
              }

              @Override
              public void onError(HealthConnectException error) {
                text.setText("Weigh-in failed: " + error);
              }
            });
  }
}
