import { Text, View } from 'react-native';
import { mockDrinkCatalog, type CatalogDrink } from '@/fixtures/contribution-catalog';
import { useTranslation } from '@/localization/language-provider';
import { DrinkPriceRow } from './drink-price-row';
import { inlineFormStyles as styles } from './inline-form-styles';
import { MAX_PRICE_CENTS, MIN_PRICE_CENTS, type VenueDrinkPrice } from './venue-extras-state';
import type { ContributionFormFeedback } from './contribution-form-feedback';

type DrinkPriceFormProps = {
  prices: readonly VenueDrinkPrice[];
  disabled?: boolean;
  onSubmit: (drinkId: string, priceCents: number) => void | Promise<void>;
  onCancel: () => void;
  catalog?: readonly CatalogDrink[];
  feedbackByDrink?: Readonly<Record<string, ContributionFormFeedback>>;
  initialPrices?: Readonly<Record<string, number>>;
};

export function DrinkPriceForm({ prices, disabled, onSubmit, onCancel, catalog = mockDrinkCatalog, feedbackByDrink, initialPrices }: DrinkPriceFormProps) {
  const { t, format } = useTranslation();
  return <View style={styles.form}>
    <Text style={styles.hint}>{t('Edit prices for any drinks you know, then save and finish.')}</Text>
    {catalog.map(drink => <DrinkPriceRow key={drink.id} drink={drink}
      priceCents={prices.find(row => row.id === drink.id)?.priceCents ?? null}
      initialPrice={initialPrices?.[drink.id]} feedback={feedbackByDrink?.[drink.id]}
      disabled={disabled} onSubmit={onSubmit} onCancel={onCancel} />)}
    <Text style={styles.hint}>{t('{min}–{max} · Up to two decimals. Serving size comes from the catalog.', { min: format.currency(MIN_PRICE_CENTS), max: format.currency(MAX_PRICE_CENTS) })}</Text>
    <Text style={styles.hint}>{feedbackByDrink
      ? t('Community-reported, not verified. Corrections save a new observation and keep your previous prices in account history.')
      : t('Community-reported, not verified. Corrections save a new observation and keep previous prices in session history.')}</Text>
    {catalog.length === 0 && <Text style={styles.hint}>{t('No drinks are available in the catalog yet.')}</Text>}
  </View>;
}
