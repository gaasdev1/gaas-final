import {visual as v} from '@/config/visual';
import { PropsWithChildren } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';

export function Surface({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  return <View style={[styles.surface, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  surface: {
    overflow: 'hidden',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: v.colors.border,
    backgroundColor: v.colors.surface
  }
});
