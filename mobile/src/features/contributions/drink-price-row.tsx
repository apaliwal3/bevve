import { useState } from 'react';
import { Keyboard, Text, TextInput, View } from 'react-native';
import { PrimaryButton } from '@/components/primary-button';
import { BevveTheme as theme } from '@/constants/theme';
import type { CatalogDrink } from '@/fixtures/contribution-catalog';
import { contributionError, drinkCategoryLabel } from '@/localization/venue-copy';
import { useTranslation } from '@/localization/language-provider';
import { useBatchedContribution } from './contribution-batch';
import type { ContributionFormFeedback } from './contribution-form-feedback';
import { inlineFormStyles as styles } from './inline-form-styles';
import { MAX_PRICE_CENTS, MIN_PRICE_CENTS, parseEuroPrice } from './venue-extras-state';

type DrinkPriceRowProps = {
  drink: CatalogDrink;
  priceCents: number | null;
  initialPrice?: number;
  disabled?: boolean;
  feedback?: ContributionFormFeedback;
  onSubmit: (drinkId: string, priceCents: number) => void | Promise<void>;
  onCancel: () => void;
};

export function DrinkPriceRow({ drink, priceCents, initialPrice, disabled: parentDisabled = false, feedback, onSubmit, onCancel }: DrinkPriceRowProps) {
  const { t, format } = useTranslation();
  const [initialEuros] = useState(() => initialPrice !== undefined ? format.decimal(initialPrice / 100, 2)
    : priceCents === null ? '' : format.decimal(priceCents / 100, 2));
  const [euros, setEuros] = useState(initialEuros);
  const [success, setSuccess] = useState<number | null>(null);
  const [submittedPrice, setSubmittedPrice] = useState<number | null>(initialPrice ?? null);
  const price = parseEuroPrice(euros);

  function save() {
    if (!price.ok) return;
    const cents = price.value;
    setSubmittedPrice(cents);
    const result = onSubmit(drink.id, cents);
    if (result) return result.then(() => { setSuccess(cents); });
    setSuccess(cents);
  }

  // Register each exact drink/serving separately so final-save retries skip
  // confirmed prices and retain the other edited drinks after a failed write.
  const batch = useBatchedContribution(`prices:${drink.id}`, euros, price.ok, save, feedback,
    feedback?.saved && price.ok && submittedPrice === price.value ? false : undefined);
  const disabled = parentDisabled || batch.saving || Boolean(feedback?.pending);
  const label = t('Price for {name} · {volume} ml in euros', { name: drink.name, volume: format.number(drink.serving_ml) });

  function cancel() {
    setEuros(initialEuros);
    setSuccess(null);
    Keyboard.dismiss();
    onCancel();
  }

  function submit() {
    if (!price.ok || disabled) return;
    const result = save();
    if (result) void result.catch(() => {});
    Keyboard.dismiss();
  }

  return <View style={styles.info}>
    <Text style={styles.label}>{drink.name}</Text>
    <Text style={styles.hint}>{t('{category} · {volume} ml', { category: drinkCategoryLabel(drink.category, t), volume: format.number(drink.serving_ml) })}</Text>
    <Text style={styles.label}>{t('EUR price (€)')}</Text>
    <TextInput accessibilityLabel={label}
      accessibilityHint={t('Use a decimal point or comma, with up to two decimal places')}
      value={euros} onChangeText={value => { setEuros(value); setSuccess(null); }} editable={!disabled}
      placeholder={t('e.g. 6.50 or 6,50')} placeholderTextColor={theme.colors.textMuted}
      selectionColor={theme.colors.purpleLight} keyboardType="decimal-pad" keyboardAppearance="dark"
      returnKeyType="done" onSubmitEditing={Keyboard.dismiss} maxLength={16} style={styles.input} />
    {euros.trim().length > 0 && !price.ok && <Text accessibilityLiveRegion="polite" style={styles.error}>{feedback && price.error === 'Use a price from €0.50 to €100 for this demo.'
      ? t('Use a price from {min} to {max}.', { min: format.currency(MIN_PRICE_CENTS), max: format.currency(MAX_PRICE_CENTS) })
      : contributionError(price.error, t, format.currency)}</Text>}
    {success !== null && (!feedback || feedback.saved) && <Text accessibilityLiveRegion="polite" style={styles.success}>{feedback
      ? t('{name}: {price} saved to your account.', { name: drink.name, price: format.currency(success) })
      : t('{name}: {price} saved for this demo session.', { name: drink.name, price: format.currency(success) })}</Text>}
    {feedback?.saving && <Text accessibilityLiveRegion="polite" style={styles.hint}>{t('Saving contribution…')}</Text>}
    {feedback?.error && <Text accessibilityRole="alert" style={styles.error}>{t('Your contribution could not be confirmed. Retry to save the same details without duplicates.')}</Text>}
    {!batch.batched && <View style={styles.actions}>
      <PrimaryButton label={t('Cancel')} variant="secondary" disabled={disabled} onPress={cancel} style={styles.button} />
      <PrimaryButton label={feedback?.pending ? t('Retry save') : t('Submit price')}
        disabled={parentDisabled || feedback?.saving || (!price.ok && !feedback?.pending)}
        onPress={feedback?.pending ? feedback.retry : submit} style={styles.button} />
    </View>}
  </View>;
}
