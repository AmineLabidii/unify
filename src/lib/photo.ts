import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

export type PickedPhoto = { uri: string; width: number; height: number };
export type PhotoSource = 'camera' | 'library';

/** Photos are stored at most this many pixels on their long edge (plenty for a phone screen). */
const LONG_EDGE = 1600;

/**
 * Takes or chooses one photo, then shrinks it to at most 1600 px on its long edge and re-encodes
 * it as JPEG. Re-encoding also drops the camera's metadata, including where the photo was taken.
 * Returns null if the person cancels, and 'denied' if the camera isn't allowed.
 */
export async function pickPhoto(source: PhotoSource): Promise<PickedPhoto | 'denied' | null> {
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return 'denied';
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
  const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;

  let image = await ImageManipulator.manipulate(asset.uri).renderAsync();
  if (Math.max(image.width, image.height) > LONG_EDGE) {
    const resize = image.width >= image.height ? { width: LONG_EDGE } : { height: LONG_EDGE };
    image = await ImageManipulator.manipulate(image).resize(resize).renderAsync();
  }
  const saved = await image.saveAsync({ compress: 0.72, format: SaveFormat.JPEG });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}
