import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { motion } from '@/theme/tokens';

type PressableScaleProps = PressableProps & {
  className?: string;
  /** Style for the animated wrapper: put alignSelf / flex here, not on the pressable. */
  containerStyle?: StyleProp<ViewStyle>;
  scaleTo?: number;
};

/**
 * A Pressable that sinks slightly under the finger (scale 0.97 on a short spring), so every
 * tap gets an immediate answer. Reduced Motion turns the scale off; colour states remain.
 */
export function PressableScale({
  className,
  containerStyle,
  scaleTo = motion.pressScale,
  onPressIn,
  onPressOut,
  disabled,
  children,
  ...rest
}: PressableScaleProps) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Animated.View style={[containerStyle, animatedStyle]}>
      <Pressable
        {...rest}
        disabled={disabled}
        className={className}
        onPressIn={(event) => {
          if (!reduceMotion && !disabled) scale.set(withSpring(scaleTo, motion.press));
          onPressIn?.(event);
        }}
        onPressOut={(event) => {
          scale.set(withSpring(1, motion.press));
          onPressOut?.(event);
        }}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}
