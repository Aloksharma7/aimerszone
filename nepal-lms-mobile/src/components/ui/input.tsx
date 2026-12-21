import { Feather } from '@expo/vector-icons';
import { forwardRef, useState } from 'react';
import { TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';

import { COLORS } from '@/constants/theme';
import { useThemeColors } from '@/hooks/use-theme-colors';

import { AppText } from './text';

export type InputFieldProps = Omit<TextInputProps, 'style'> & {
  label?: string;
  error?: string;
  containerClassName?: string;
};

/**
 * DESIGN-SYSTEM.md §7.4. Works as a plain controlled input, or as the
 * `render`ed field inside `react-hook-form`'s `<Controller>` — pass
 * `value`/`onChangeText`/`onBlur`/`ref` straight through.
 */
export const InputField = forwardRef<TextInput, InputFieldProps>(function InputField(
  { label, error, containerClassName = '', multiline, editable = true, onFocus, onBlur, accessibilityLabel, accessibilityState, ...props },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const hasError = Boolean(error);
  const { textMuted, isDark } = useThemeColors();

  // §2.4: deep `-700` status text goes muddy on a dark surface — the error
  // icon (a raw `color` prop, can't take a `dark:` className) swaps to the
  // mid-tone `-500` in dark mode, mirroring the `dark:text-danger-500`
  // class on the caption below it.
  const errorIconColor = isDark ? COLORS.danger[500] : COLORS.danger[700];

  // Resting state used to be a transparent border, relying entirely on the
  // `surface-sunken` fill to read as "a field" — on a real device that fill
  // sits only a few RGB units from the surrounding `background`/`surface`
  // (worse in dark mode), so unfocused inputs were nearly invisible. A
  // persistent visible border at rest (not just on focus) is what
  // Material's outlined text fields and most professional form UIs do
  // specifically so a field reads as an interactive element without
  // depending on fill contrast alone.
  const borderClass = hasError
    ? 'border-[1.5px] border-danger-500'
    : focused
      ? 'border-[1.5px] border-accent-600 dark:border-accent-500'
      : 'border-[1.5px] border-border-strong';

  return (
    // §7.4 disabled state — "60% opacity on everything," applied once at
    // the container so the label dims along with the field instead of only
    // the input itself.
    <View className={`${editable ? '' : 'opacity-60'} ${containerClassName}`}>
      {label ? (
        <AppText variant="label" className="mb-2 text-text-secondary">
          {label}
        </AppText>
      ) : null}
      <TextInput
        ref={ref}
        multiline={multiline}
        editable={editable}
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={{ disabled: !editable, ...accessibilityState }}
        placeholderTextColor={textMuted}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        className={`rounded-xs bg-surface-sunken px-4 font-inter-regular text-body text-text-primary ${borderClass} ${
          multiline ? 'min-h-[96px] py-3' : 'h-[52px]'
        }`}
        textAlignVertical={multiline ? 'top' : 'center'}
        {...props}
      />
      {hasError ? (
        <View className="mt-1 flex-row items-center">
          <Feather name="alert-circle" size={14} color={errorIconColor} />
          <AppText variant="caption" className="ml-1 text-danger-700 dark:text-danger-500">
            {error}
          </AppText>
        </View>
      ) : null}
    </View>
  );
});
