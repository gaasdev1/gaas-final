import {visual as v} from '@/config/visual';
import {Text} from '@/components/Typography';
import { ReactNode } from 'react';
import { Pressable, StyleSheet} from 'react-native';

export function ActionButton({
  children,
  label,
  onPress,
  variant = 'dark'
}: {
  children: ReactNode;
  label: string;
  onPress: () => void;
  variant?: 'dark' | 'hot';
}) {
  return (
    <Pressable onPress={onPress} style={[styles.button, variant === 'hot' && styles.hot]}>
      {children}
      <Text style={[styles.label, variant === 'hot' && styles.hotLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minWidth: 78,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    backgroundColor: v.colors.raised,
    borderWidth: 1,
    borderColor: v.colors.border,
    paddingHorizontal: 11
  },
  hot: {
    backgroundColor: v.colors.accent,
    borderColor: v.colors.accent
  },
  label: {
    color: v.colors.text,
    fontSize: 11,
    fontWeight: '900'
  },
  hotLabel: {
    color: v.colors.onAccent
  }
});
