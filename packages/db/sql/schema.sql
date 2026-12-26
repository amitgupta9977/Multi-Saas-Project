-- UUID generate karne ke liye extension enable karein
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==========================================
-- 1. CORE: USERS, PLANS, BUSINESSES & MODULES
-- ==========================================

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    phone TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE,
    password_hash TEXT, -- Agar Supabase Auth use karein toh isko auth.users.id se link kar sakte hain
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL, -- 'Free Trial', 'Basic', 'Pro'
    price_monthly NUMERIC(10, 2) DEFAULT 0,
    max_staff INT DEFAULT 3,
    included_modules JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE businesses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL, -- e.g. 'sharma-cafe' (QR & custom link ke liye)
    business_type TEXT NOT NULL CHECK (business_type IN ('cafe', 'retail', 'travels', 'custom')),
    logo_url TEXT,
    gst_number TEXT,
    address TEXT,
    invoice_prefix TEXT DEFAULT 'INV',
    thermal_print_size TEXT DEFAULT '80mm' CHECK (thermal_print_size IN ('58mm', '80mm', 'A4')),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    plan_id UUID REFERENCES plans(id),
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date DATE NOT NULL,
    status TEXT DEFAULT 'trial' CHECK (status IN ('trial', 'active', 'expired'))
);

CREATE TABLE modules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE NOT NULL, -- 'inventory', 'pos_billing', 'cafe_qr', 'bus_booking', 'staff_mgmt'
    name TEXT NOT NULL,
    description TEXT
);

-- Feature Flag Table: Kis business mein kaunsa module ON hai
CREATE TABLE business_modules (
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    module_id UUID REFERENCES modules(id) ON DELETE CASCADE,
    is_enabled BOOLEAN DEFAULT TRUE,
    config JSONB DEFAULT '{}'::jsonb, -- Razorpay keys, table settings etc.
    PRIMARY KEY (business_id, module_id)
);

CREATE TABLE business_staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'cashier', 'kitchen', 'driver')),
    permissions JSONB DEFAULT '{}'::jsonb,
    is_active BOOLEAN DEFAULT TRUE,
    UNIQUE (business_id, user_id)
);

CREATE TABLE staff_attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    staff_id UUID REFERENCES business_staff(id) ON DELETE CASCADE,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    check_in TIMESTAMPTZ,
    check_out TIMESTAMPTZ,
    status TEXT DEFAULT 'present' CHECK (status IN ('present', 'absent', 'half_day')),
    UNIQUE (staff_id, date)
);

-- ==========================================
-- 2. COMMON: CUSTOMERS, INVENTORY, BILLING & EXPENSES
-- ==========================================

CREATE TABLE customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    loyalty_points INT DEFAULT 0,
    total_due NUMERIC(10, 2) DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    category TEXT,
    name TEXT NOT NULL,
    sku_or_barcode TEXT,
    hsn_sac_code TEXT,
    type TEXT DEFAULT 'product' CHECK (type IN ('product', 'menu_item', 'raw_material')),
    price NUMERIC(10, 2) NOT NULL,
    tax_rate NUMERIC(5, 2) DEFAULT 0, -- GST %
    stock_qty NUMERIC(10, 2) DEFAULT 0,
    low_stock_alert NUMERIC(10, 2) DEFAULT 5,
    image_url TEXT,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE stock_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    item_id UUID REFERENCES items(id) ON DELETE CASCADE,
    change_qty NUMERIC(10, 2) NOT NULL, -- +10 ya -2
    reason TEXT CHECK (reason IN ('purchase', 'sale', 'wastage', 'manual')),
    updated_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    customer_id UUID REFERENCES customers(id),
    invoice_number TEXT NOT NULL,
    source_module TEXT CHECK (source_module IN ('pos', 'cafe_qr', 'bus_booking')),
    customer_name TEXT,
    customer_phone TEXT,
    subtotal NUMERIC(10, 2) NOT NULL,
    tax_amount NUMERIC(10, 2) DEFAULT 0,
    total_amount NUMERIC(10, 2) NOT NULL,
    payment_status TEXT DEFAULT 'pending' CHECK (payment_status IN ('paid', 'pending', 'partial')),
    payment_method TEXT CHECK (payment_method IN ('upi', 'cash', 'card', 'gateway')),
    gateway_txn_id TEXT, -- Razorpay / Cashfree Transaction ID
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (business_id, invoice_number)
);

CREATE TABLE invoice_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE,
    item_id UUID REFERENCES items(id),
    item_name TEXT NOT NULL,
    qty NUMERIC(10, 2) NOT NULL,
    unit_price NUMERIC(10, 2) NOT NULL,
    total_price NUMERIC(10, 2) NOT NULL
);

CREATE TABLE customer_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_id UUID REFERENCES customers(id) ON DELETE CASCADE,
    invoice_id UUID REFERENCES invoices(id),
    type TEXT NOT NULL CHECK (type IN ('debit', 'credit')), -- debit = udhaar diya, credit = paisa mila
    amount NUMERIC(10, 2) NOT NULL,
    note TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    category TEXT NOT NULL, -- 'fuel', 'rent', 'salary', 'supplies', 'other'
    amount NUMERIC(10, 2) NOT NULL,
    payment_method TEXT DEFAULT 'cash',
    note TEXT,
    added_by UUID REFERENCES users(id),
    expense_date DATE DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE notifications_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    type TEXT NOT NULL, -- 'whatsapp_bill', 'low_stock', 'new_order'
    recipient TEXT NOT NULL,
    status TEXT DEFAULT 'sent',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- 3. MODULE A: CAFE QR & PREPAYMENT
-- ==========================================

CREATE TABLE cafe_tables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    table_number TEXT NOT NULL,
    qr_code_url TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    UNIQUE (business_id, table_number)
);

CREATE TABLE cafe_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    table_id UUID REFERENCES cafe_tables(id),
    invoice_id UUID REFERENCES invoices(id),
    order_status TEXT DEFAULT 'pending_payment' CHECK (order_status IN ('pending_payment', 'new', 'preparing', 'ready', 'served')),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==========================================
-- 4. MODULE B: TRAVELS & BUS BOOKING
-- ==========================================

CREATE TABLE vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    vehicle_number TEXT NOT NULL,
    type TEXT CHECK (type IN ('bus', 'bolero', 'swift', 'other')),
    total_seats INT NOT NULL,
    driver_id UUID REFERENCES business_staff(id)
);

CREATE TABLE routes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    origin TEXT NOT NULL,
    destination TEXT NOT NULL,
    base_fare NUMERIC(10, 2) NOT NULL,
    distance_km NUMERIC(6, 2)
);

CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID REFERENCES businesses(id) ON DELETE CASCADE,
    vehicle_id UUID REFERENCES vehicles(id),
    route_id UUID REFERENCES routes(id),
    invoice_id UUID REFERENCES invoices(id),
    passenger_name TEXT NOT NULL,
    passenger_phone TEXT NOT NULL,
    seat_numbers TEXT[], -- e.g. ARRAY['A1', 'A2']
    travel_date DATE NOT NULL,
    status TEXT DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Default Modules Seed Data
INSERT INTO modules (code, name, description) VALUES
('inventory', 'Inventory Management', 'Stock in/out, low stock alerts, barcode'),
('pos_billing', 'POS & Billing', 'GST/Non-GST invoicing and thermal printing'),
('cafe_qr', 'Cafe QR Ordering', 'Table QR menu, prepayment, live KDS'),
('bus_booking', 'Travels & Bus Booking', 'Routes, seat layouts, ticket booking'),
('staff_mgmt', 'Staff & Attendance', 'Roles, permissions, daily attendance')
ON CONFLICT (code) DO NOTHING;