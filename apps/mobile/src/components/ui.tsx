import { ReactNode, useState } from 'react';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { symbols, type SymbolName } from '@/src/theme/symbols';
import { tokens } from '@/src/theme/tokens';

export function Button({
  label,
  onPress,
  symbol,
  tone = 'primary',
  busy = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  symbol: SymbolName;
  tone?: 'primary' | 'secondary';
  busy?: boolean;
  accessibilityLabel?: string;
}) {
  const primary = tone === 'primary';
  const text = busy ? 'Working' : label;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? text}
      accessibilityState={{ disabled: busy, busy }}
      disabled={busy}
      onPress={onPress}
      style={[styles.button, primary ? styles.primary : styles.secondary]}
    >
      <SymbolView name={symbol} tintColor={primary ? tokens.color.accentText : tokens.color.text} size={22} />
      <Text style={[styles.buttonText, primary ? styles.primaryText : styles.secondaryText]}>{text}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  hint,
  secureTextEntry,
  autoCapitalize = 'none',
  keyboardType,
  inputMode,
  textContentType,
  autoComplete,
  multiline = false,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  hint?: string;
  secureTextEntry?: boolean;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  keyboardType?: TextInputProps['keyboardType'];
  inputMode?: TextInputProps['inputMode'];
  textContentType?: TextInputProps['textContentType'];
  autoComplete?: TextInputProps['autoComplete'];
  multiline?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={tokens.color.textSecondary}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        keyboardType={keyboardType}
        inputMode={inputMode}
        textContentType={textContentType}
        autoComplete={autoComplete}
        multiline={multiline}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, multiline ? styles.inputMultiline : null, focused ? styles.inputFocused : null]}
      />
      {hint ? <Text style={styles.caption}>{hint}</Text> : null}
    </View>
  );
}

export function ChoiceGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | '';
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={selected ? `${option.label}, selected` : option.label}
            onPress={() => onChange(option.value)}
            style={[styles.choice, selected ? styles.choiceSelected : null]}
          >
            <SymbolView name={selected ? symbols.check : symbols.circle} tintColor={tokens.color.text} size={26} />
            <Text style={styles.choiceLabel}>{option.label}</Text>
            {selected ? <Text style={styles.selected}>Selected</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function Banner({ symbol, title, body, children }: { symbol: SymbolName; title: string; body?: string; children?: ReactNode }) {
  return (
    <View style={styles.card} accessibilityRole="text" accessibilityLabel={[title, body].filter(Boolean).join('. ')}>
      <View style={styles.row}>
        <SymbolView name={symbol} tintColor={tokens.color.text} size={26} />
        <Text style={styles.section}>{title}</Text>
      </View>
      {body ? <Text style={styles.body}>{body}</Text> : null}
      {children}
    </View>
  );
}

export function Badge({ symbol, label }: { symbol: SymbolName; label: string }) {
  return (
    <View style={styles.badge} accessibilityRole="text" accessibilityLabel={label}>
      <SymbolView name={symbol} tintColor={tokens.color.text} size={20} />
      <Text style={styles.captionStrong}>{label}</Text>
    </View>
  );
}

export function Meta({ symbol, label }: { symbol: SymbolName; label: string }) {
  return (
    <View style={styles.row}>
      <SymbolView name={symbol} tintColor={tokens.color.text} size={22} />
      <Text style={styles.body}>{label}</Text>
    </View>
  );
}

export function Disclosure({ symbol, title, children }: { symbol: SymbolName; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}, ${open ? 'open' : 'closed'}`}
        onPress={() => setOpen((value) => !value)}
        style={styles.disclosure}
      >
        <SymbolView name={symbol} tintColor={tokens.color.text} size={26} />
        <Text style={styles.section}>{title}</Text>
        <SymbolView name={open ? symbols.chevronUp : symbols.chevronDown} tintColor={tokens.color.text} size={24} />
        <Text style={styles.captionStrong}>{open ? 'Open' : 'Closed'}</Text>
      </Pressable>
      {open ? <View style={styles.stack}>{children}</View> : null}
    </View>
  );
}

export function UpgradeLink({ label = 'See AllCrew Pro' }: { label?: string }) {
  return (
    <Link href="/paywall" asChild>
      <Pressable accessibilityRole="button" accessibilityLabel={label} style={styles.upgrade}>
        <SymbolView name={symbols.tag} tintColor={tokens.color.text} size={22} />
        <Text style={[styles.buttonText, styles.secondaryText]}>{label}</Text>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: tokens.touch,
    borderRadius: tokens.radius,
    paddingHorizontal: tokens.space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space.sm,
  },
  primary: {
    backgroundColor: tokens.color.accent,
  },
  secondary: {
    backgroundColor: tokens.color.background,
    borderColor: tokens.color.border,
    borderWidth: 2,
  },
  upgrade: {
    minHeight: tokens.touch,
    borderRadius: tokens.radius,
    paddingHorizontal: tokens.space.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.space.sm,
    backgroundColor: tokens.color.background,
    borderColor: tokens.color.border,
    borderWidth: 2,
  },
  buttonText: {
    fontSize: tokens.font.button,
    fontWeight: '800',
    flexShrink: 1,
  },
  primaryText: {
    color: tokens.color.accentText,
  },
  secondaryText: {
    color: tokens.color.text,
  },
  field: {
    gap: tokens.space.xs,
  },
  label: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    fontWeight: '800',
  },
  input: {
    minHeight: tokens.touch,
    borderWidth: 2,
    borderColor: tokens.color.border,
    borderRadius: tokens.radius,
    paddingHorizontal: tokens.space.md,
    paddingVertical: tokens.space.sm,
    color: tokens.color.text,
    backgroundColor: tokens.color.background,
    fontSize: tokens.font.body,
  },
  inputMultiline: {
    minHeight: 120,
    textAlignVertical: 'top',
  },
  inputFocused: {
    borderWidth: 3,
  },
  caption: {
    color: tokens.color.textSecondary,
    fontSize: tokens.font.caption,
    lineHeight: 22,
  },
  captionStrong: {
    color: tokens.color.text,
    fontSize: tokens.font.caption,
    lineHeight: 22,
    fontWeight: '800',
  },
  choice: {
    minHeight: tokens.touch,
    borderWidth: 2,
    borderColor: tokens.color.border,
    borderRadius: tokens.radius,
    paddingHorizontal: tokens.space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
    backgroundColor: tokens.color.background,
  },
  choiceSelected: {
    backgroundColor: tokens.color.surface,
    borderWidth: 3,
  },
  choiceLabel: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    fontWeight: '700',
    flexShrink: 1,
  },
  selected: {
    color: tokens.color.text,
    fontSize: tokens.font.caption,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
  card: {
    backgroundColor: tokens.color.surface,
    borderColor: tokens.color.border,
    borderWidth: 2,
    borderRadius: tokens.radius,
    padding: tokens.space.md,
    gap: tokens.space.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
  },
  section: {
    color: tokens.color.text,
    fontSize: tokens.font.section,
    lineHeight: 30,
    fontWeight: '800',
    flexShrink: 1,
  },
  body: {
    color: tokens.color.text,
    fontSize: tokens.font.body,
    lineHeight: tokens.font.line,
    flexShrink: 1,
  },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.xs,
    borderWidth: 2,
    borderColor: tokens.color.border,
    borderRadius: tokens.radius,
    backgroundColor: tokens.color.background,
    paddingHorizontal: tokens.space.sm,
    minHeight: 40,
  },
  disclosure: {
    minHeight: tokens.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space.sm,
    flexWrap: 'wrap',
  },
  stack: {
    gap: tokens.space.md,
  },
});
