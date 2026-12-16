import type { CustomerForm, DeliveryForm, FieldErrors } from '../checkout.types';

/** Colombian departments (+ Bogotá D.C.) for the delivery region. */
export const REGIONS = [
  'Amazonas', 'Antioquia', 'Arauca', 'Atlántico', 'Bogotá D.C.', 'Bolívar', 'Boyacá', 'Caldas',
  'Caquetá', 'Casanare', 'Cauca', 'Cesar', 'Chocó', 'Córdoba', 'Cundinamarca', 'Guainía',
  'Guaviare', 'Huila', 'La Guajira', 'Magdalena', 'Meta', 'Nariño', 'Norte de Santander',
  'Putumayo', 'Quindío', 'Risaralda', 'San Andrés y Providencia', 'Santander', 'Sucre', 'Tolima',
  'Valle del Cauca', 'Vaupés', 'Vichada',
] as const;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Colombian mobile: 10 digits starting with 3, optional +57. */
const PHONE = /^(\+?57)?3\d{9}$/;

export const normalizePhone = (phone: string): string => {
  const compact = phone.replace(/[\s()-]/g, '');
  return compact.startsWith('+') ? compact : `+57${compact.replace(/^57(?=3\d{9}$)/, '')}`;
};

export function validateCustomer(customer: CustomerForm): FieldErrors<CustomerForm> {
  const errors: FieldErrors<CustomerForm> = {};
  if (customer.fullName.trim().length < 3) errors.fullName = 'Enter your full name';
  if (!EMAIL.test(customer.email.trim())) errors.email = 'Enter a valid email';
  if (!PHONE.test(customer.phoneNumber.replace(/[\s()-]/g, ''))) {
    errors.phoneNumber = 'Enter a 10-digit mobile number';
  }
  return errors;
}

export function validateDelivery(delivery: DeliveryForm): FieldErrors<DeliveryForm> {
  const errors: FieldErrors<DeliveryForm> = {};
  if (delivery.addressLine1.trim().length < 5) errors.addressLine1 = 'Enter the delivery address';
  if (delivery.addressLine2.length > 200) errors.addressLine2 = 'Too long';
  if (delivery.city.trim().length < 2) errors.city = 'Enter the city';
  if (!(REGIONS as readonly string[]).includes(delivery.region)) errors.region = 'Choose a department';
  if (delivery.postalCode && !/^\d{6}$/.test(delivery.postalCode)) {
    errors.postalCode = 'Postal code has 6 digits';
  }
  return errors;
}

export const hasErrors = (errors: object): boolean => Object.keys(errors).length > 0;
