export type BusinessType = 'cafe' | 'retail' | 'travels' | 'custom';

export type StaffRole = 'owner' | 'manager' | 'cashier' | 'kitchen' | 'driver';

export type ModuleCode =
  | 'inventory'
  | 'pos_billing'
  | 'cafe_qr'
  | 'bus_booking'
  | 'staff_mgmt';

export interface Business {
  id: string;
  name: string;
  slug: string;
  business_type: BusinessType;
  gst_number?: string | null;
  invoice_prefix: string;
  thermal_print_size: '58mm' | '80mm' | 'A4';
  is_active: boolean;
}

export interface BusinessAccess {
  business: Business;
  role: StaffRole;
  enabled_modules: ModuleCode[];
}