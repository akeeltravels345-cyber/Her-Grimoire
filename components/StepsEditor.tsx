import React, { useMemo } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { theme } from '../constants/theme';
import { F } from './rd';

/**
 * Step-by-step editor over a plain newline-joined string, so the stored
 * shape stays `description: string` everywhere (sync, library, exports).
 * Each line is one step; empty rows are dropped on change.
 */

export function splitSteps(value: string): string[] {
  return (value || '').split('\n').map(s => s.replace(/^\s*(step\s*\d+\s*[:.\-]\s*|\d+\s*[.)]\s*)/i, '').trim()).filter(Boolean);
}

export default function StepsEditor({ value, onChange, placeholder, addLabel, rowPlaceholder }: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  addLabel?: string;
  rowPlaceholder?: (i: number) => string;
}) {
  // Keep one trailing empty row so there is always somewhere to type.
  const rows = useMemo(() => {
    const lines = (value || '').split('\n');
    const trimmed = lines.length > 0 && lines[lines.length - 1] === '' ? lines : [...lines, ''];
    return trimmed.length === 1 && trimmed[0] === '' ? [''] : trimmed;
  }, [value]);

  const setRow = (index: number, text: string) => {
    const next = [...rows];
    next[index] = text.replace(/\n/g, ' ');
    // Drop interior blanks only on explicit remove; keep while typing.
    onChange(next.join('\n').replace(/\n+$/, ''));
  };

  const addRow = () => {
    Haptics.selectionAsync();
    onChange((value ? value.replace(/\n+$/, '') + '\n' : '') + '');
  };

  const removeRow = (index: number) => {
    Haptics.selectionAsync();
    const next = rows.filter((_, i) => i !== index);
    onChange(next.join('\n').replace(/\n+$/, ''));
  };

  return (
    <View style={st.wrap}>
      {rows.map((line, i) => (
        <View key={i} style={st.row}>
          <Text style={st.num}>{i + 1}</Text>
          <TextInput
            style={st.input}
            value={line}
            onChangeText={t => setRow(i, t)}
            placeholder={i === 0 ? (placeholder || 'Light the candle…') : (rowPlaceholder ? rowPlaceholder(i) : `Step ${i + 1}`)}
            placeholderTextColor={theme.textMuted}
            multiline
            textAlignVertical="top"
          />
          {rows.length > 1 && line !== '' ? (
            <Pressable onPress={() => removeRow(i)} hitSlop={8} accessibilityLabel={`Remove step ${i + 1}`}>
              <MaterialIcons name="close" size={16} color={theme.textMuted} />
            </Pressable>
          ) : <View style={{ width: 16 }} />}
        </View>
      ))}
      <Pressable style={st.addBtn} onPress={addRow} accessibilityRole="button" accessibilityLabel={addLabel || "Add a step"}>
        <MaterialIcons name="add" size={16} color={theme.primary} />
        <Text style={st.addText}>{addLabel || 'Add step'}</Text>
      </Pressable>
    </View>
  );
}

/** Read-only numbered rendering for detail screens. */
export function StepsList({ value, bodyStyle }: { value: string; bodyStyle?: any }) {
  const steps = splitSteps(value);
  if (steps.length === 0) return null;
  if (steps.length === 1) return <Text style={bodyStyle}>{steps[0]}</Text>;
  return (
    <View style={{ gap: 10 }}>
      {steps.map((s, i) => (
        <View key={i} style={st.readRow}>
          <Text style={st.readNum}>{i + 1}</Text>
          <Text style={[bodyStyle, { flex: 1 }]}>{s}</Text>
        </View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  num: {
    fontFamily: F.display, fontSize: 16, color: '#CBB27A',
    width: 18, textAlign: 'right', paddingTop: 12,
  },
  input: {
    flex: 1, fontFamily: F.sans, fontSize: 14, color: theme.textPrimary,
    backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10, minHeight: 42,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, marginLeft: 28 },
  addText: { fontFamily: F.sansMedium, fontSize: 13, color: theme.primary },
  readRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  readNum: { fontFamily: F.display, fontSize: 17, color: '#CBB27A', width: 18, textAlign: 'right', lineHeight: 24 },
});
