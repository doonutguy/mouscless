import { CameraView, useCameraPermissions } from 'expo-camera';
import { Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { isBarcode } from '@/lib/barcode';

import { Button, Card, Field, Screen, T } from './ui';

/** Reads one barcode, by camera or typed in, and hands it over once. */
export function BarcodeScanner({ onCode, onCancel }: {
  onCode: (barcode: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [permission, askPermission] = useCameraPermissions();
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState(false);
  const [looking, setLooking] = useState(false);
  // The camera reports the same code many times a second, faster than state updates.
  const done = useRef(false);

  const use = async (code: string) => {
    if (done.current) return;
    done.current = true;
    setLooking(true);
    await onCode(code);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Scan a barcode' }} />
      <Card>
        {looking ? (
          <T accessibilityLiveRegion="polite">Looking it up…</T>
        ) : permission?.granted ? (
          <>
            <T>Point the camera at the barcode.</T>
            <CameraView
              style={styles.camera}
              barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
              onBarcodeScanned={({ data }) => {
                if (isBarcode(data)) use(data);
              }}
            />
          </>
        ) : permission && !permission.canAskAgain ? (
          <T>The camera is switched off for this app. You can allow it in your phone's settings, or type the number below.</T>
        ) : (
          <>
            <T>The app needs the camera to read a barcode. It doesn't save pictures.</T>
            <Button label="Allow camera" kind="main" onPress={askPermission} />
          </>
        )}
        <T size="small" tone="quiet">Only the barcode number is sent to Open Food Facts, a free food database.</T>
      </Card>
      {looking ? null : (
        <Card>
          <Field label="Or type the number under it" value={typed} onChange={setTyped} />
          {problem ? <T tone="danger" accessibilityLiveRegion="polite">A barcode has 8 to 14 digits.</T> : null}
          <Button label="Look it up" onPress={() => (isBarcode(typed.trim()) ? use(typed.trim()) : setProblem(true))} />
        </Card>
      )}
      <Button label="Back to foods" onPress={onCancel} />
    </Screen>
  );
}

const styles = StyleSheet.create({ camera: { height: 260, borderRadius: 12, overflow: 'hidden' } });
