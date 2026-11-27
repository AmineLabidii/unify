import { Pressable } from 'react-native';

import { Text } from './Text';

type TextLinkProps = {
  children: string;
  onPress: () => void;
  accessibilityHint?: string;
};

/** Inline green link with a comfortable tap area. */
export function TextLink({ children, onPress, accessibilityHint }: TextLinkProps) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
      className="rounded-xs active:opacity-70"
    >
      <Text variant="body-strong" tone="primary" style={{ textDecorationLine: 'underline' }}>
        {children}
      </Text>
    </Pressable>
  );
}
