import type { DocumentType } from '@minieshop/contracts/checkout/client';
import * as Card from '@luiquecruz/ui/card';
import { Field, Input } from '@luiquecruz/ui/input';
import { useI18n } from '../../i18n';
import { formatBrazilPhone, formatCpf } from '../../utils/checkoutMasks';

export interface CheckoutIdentificationValues {
  fullName: string;
  email: string;
  phone: string;
  cpf: string;
}

export interface CheckoutIdentificationSectionProps {
  values: CheckoutIdentificationValues;
  supportedDocumentTypes: readonly DocumentType[];
  getError: (path: string) => string | undefined;
  registerFieldRef: (
    path: string,
  ) => (el: HTMLInputElement | HTMLSelectElement | null) => void;
  onFieldChange: (
    path:
      | 'customer.fullName'
      | 'customer.email'
      | 'customer.phone'
      | 'customer.document.value',
    value: string,
  ) => void;
  onFieldBlur: (
    path:
      | 'customer.fullName'
      | 'customer.email'
      | 'customer.phone'
      | 'customer.document.value',
  ) => void;
}

/**
 * Section 1 — Shopper Identification (name, email, phone with delivery rationale, and CPF).
 */
export function CheckoutIdentificationSection({
  values,
  supportedDocumentTypes,
  getError,
  registerFieldRef,
  onFieldChange,
  onFieldBlur,
}: CheckoutIdentificationSectionProps) {
  const { t } = useI18n();
  const supportsCpf = supportedDocumentTypes.includes('CPF');

  return (
    <section aria-labelledby="checkout-section-1">
      <Card.Root>
        <Card.Header>
          <h2
            id="checkout-section-1"
            className="m-0 text-lg font-extrabold text-fg-heading"
          >
            {t('checkout.section1Title')}
          </h2>
        </Card.Header>
        <Card.Body className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field
              id="checkout-full-name"
              label={t('checkout.fullNameLabel')}
              error={getError('customer.fullName')}
              errorLiveMode="none"
              required
            >
              {(controlProps) => (
                <Input
                  {...controlProps}
                  ref={registerFieldRef('customer.fullName')}
                  type="text"
                  autoComplete="name"
                  placeholder={t('checkout.fullNamePlaceholder')}
                  value={values.fullName}
                  onChange={(e) =>
                    onFieldChange('customer.fullName', e.target.value)
                  }
                  onBlur={() => onFieldBlur('customer.fullName')}
                />
              )}
            </Field>
          </div>

          <Field
            id="checkout-email"
            label={t('checkout.emailLabel')}
            error={getError('customer.email')}
            errorLiveMode="none"
            required
          >
            {(controlProps) => (
              <Input
                {...controlProps}
                ref={registerFieldRef('customer.email')}
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder={t('checkout.emailPlaceholder')}
                value={values.email}
                onChange={(e) => onFieldChange('customer.email', e.target.value)}
                onBlur={() => onFieldBlur('customer.email')}
              />
            )}
          </Field>

          <Field
            id="checkout-phone"
            label={t('checkout.phoneLabel')}
            description={t('checkout.phoneDescription')}
            error={getError('customer.phone')}
            errorLiveMode="none"
            required
          >
            {(controlProps) => (
              <Input
                {...controlProps}
                ref={registerFieldRef('customer.phone')}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder={t('checkout.phonePlaceholder')}
                value={values.phone}
                onChange={(e) =>
                  onFieldChange(
                    'customer.phone',
                    formatBrazilPhone(e.target.value),
                  )
                }
                onBlur={() => onFieldBlur('customer.phone')}
              />
            )}
          </Field>

          {supportsCpf && (
            <div className="sm:col-span-2">
              <Field
                id="checkout-cpf"
                label={t('checkout.cpfLabel')}
                description={t('checkout.cpfDescription')}
                error={getError('customer.document.value')}
                errorLiveMode="none"
                required
              >
                {(controlProps) => (
                  <Input
                    {...controlProps}
                    ref={registerFieldRef('customer.document.value')}
                    type="text"
                    inputMode="numeric"
                    placeholder={t('checkout.cpfPlaceholder')}
                    value={values.cpf}
                    onChange={(e) =>
                      onFieldChange(
                        'customer.document.value',
                        formatCpf(e.target.value),
                      )
                    }
                    onBlur={() => onFieldBlur('customer.document.value')}
                  />
                )}
              </Field>
            </div>
          )}
        </Card.Body>
      </Card.Root>
    </section>
  );
}

export default CheckoutIdentificationSection;
