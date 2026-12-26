import type { BusinessAccess } from '@biz-os/types';

export function resolveDashboardRoute(access: BusinessAccess): string {
  const { business, enabled_modules } = access;

  if (business.business_type === 'cafe' && enabled_modules.includes('cafe_qr')) {
    return `/b/${business.slug}/cafe`;
  }
  if (business.business_type === 'travels' && enabled_modules.includes('bus_booking')) {
    return `/b/${business.slug}/travels`;
  }
  if (enabled_modules.includes('inventory') || enabled_modules.includes('pos_billing')) {
    return `/b/${business.slug}/inventory`;
  }
  return `/b/${business.slug}/dashboard`;
}