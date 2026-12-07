import React from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import { font } from '../theme';

/** Küçük büyük harfli başlık. Türkçe büyük harf (i → İ) için yerel dönüşüm kullanır. */
export default function Eyebrow({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const text = React.Children.toArray(children).join('');
  return <Text style={[font.eyebrow, style]}>{text.toLocaleUpperCase('tr')}</Text>;
}
