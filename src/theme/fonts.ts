import { Rubik_400Regular } from '@expo-google-fonts/rubik/400Regular';
import { Rubik_500Medium } from '@expo-google-fonts/rubik/500Medium';
import { Rubik_600SemiBold } from '@expo-google-fonts/rubik/600SemiBold';
import { Rubik_700Bold } from '@expo-google-fonts/rubik/700Bold';
import { useFonts } from 'expo-font';

/**
 * Rubik covers Latin (English, French) and Arabic in one family, so all three languages share
 * one voice. Each weight is imported on its own path so unused weights stay out of the bundle.
 */
export function useAppFonts(): [loaded: boolean, error: Error | null] {
  return useFonts({ Rubik_400Regular, Rubik_500Medium, Rubik_600SemiBold, Rubik_700Bold });
}
