import { CameraView, useCameraPermissions } from 'expo-camera';
import { File } from 'expo-file-system';
import { Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';

import { readLabelPicture, throwAway } from '@/devices/label';
import type { Label } from '@/lib/label';

import { Button, Card, Screen, T } from './ui';

/** Takes one picture of a nutrition table and hands over the numbers in it. */
export function LabelCamera({ note, onRead, onType, onCancel }: {
  note?: string;
  onRead: (label: Label) => void;
  onType: () => void;
  onCancel: () => void;
}) {
  const [permission, askPermission] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const camera = useRef<CameraView>(null);

  const attempt = async (getPicture: () => Promise<string | null>, isOurs: boolean) => {
    setBusy(true);
    setProblem(null);
    try {
      const uri = await getPicture();
      if (!uri) return;
      const label = await readLabelPicture(uri).finally(() => {
        if (isOurs) throwAway(uri);
      });
      if (label.kcal === null && label.protein_g === null) {
        setProblem('No calories found in that picture. Hold the phone straight above the table, close enough to fill the frame, with good light.');
      } else {
        onRead(label);
      }
    } catch {
      setProblem('That picture could not be read. Try again, or type the numbers.');
    } finally {
      setBusy(false);
    }
  };

  const shoot = () => attempt(async () => (await camera.current?.takePictureAsync({ quality: 0.8, shutterSound: false }))?.uri ?? null, true);
  const choose = () =>
    attempt(async () => {
      const choice = await File.pickFileAsync({ mimeTypes: ['image/*'] });
      return choice.canceled ? null : choice.result.uri;
    }, false);

  return (
    <Screen footer={permission?.granted ? <Button label={busy ? 'Reading…' : 'Read the label'} kind="main" disabled={busy || !ready} onPress={shoot} /> : undefined}>
      <Stack.Screen options={{ title: 'Read the label' }} />
      <Card>
        {note ? <T>{note}</T> : null}
        {permission?.granted ? (
          <>
            <T>Fill the frame with the nutrition table.</T>
            <CameraView ref={camera} style={styles.camera} onCameraReady={() => setReady(true)} />
          </>
        ) : permission && !permission.canAskAgain ? (
          <T>The camera is switched off for this app. You can allow it in your phone's settings, or type the numbers.</T>
        ) : (
          <Button label="Allow camera" kind="main" onPress={askPermission} />
        )}
        {problem ? <T tone="danger" accessibilityLiveRegion="polite">{problem}</T> : null}
        <T size="small" tone="quiet">The picture is read on your phone, without internet, and then deleted.</T>
      </Card>
      <Button label="Type the numbers myself" disabled={busy} onPress={onType} />
      <Button label="Use a photo I already have" disabled={busy} onPress={choose} />
      <Button label="Back to foods" disabled={busy} onPress={onCancel} />
    </Screen>
  );
}

const styles = StyleSheet.create({ camera: { height: 360, borderRadius: 12, overflow: 'hidden' } });
