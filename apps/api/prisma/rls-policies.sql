-- PostgreSQL Row-Level Security (RLS) Policies for DEVI Jewelry Platform
-- Apply to PostgreSQL 16+ deployments alongside schema.postgresql.prisma / schema.postgres.prisma.
-- Ensure your application executes:
--   SET LOCAL app.current_user_id = '<uuid>';
--   SET LOCAL app.current_user_role = 'customer' | 'admin';
-- inside each transaction for full defense-in-depth enforcement.

ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "addresses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cart_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "wishlists" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "order_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "shipments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "shipment_tracking_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "return_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "bespoke_appointments" ENABLE ROW LEVEL SECURITY;

CREATE POLICY users_self_or_admin ON "users"
  USING (
    current_setting('app.current_user_role', true) = 'admin'
    OR id::text = current_setting('app.current_user_id', true)
  );

CREATE POLICY addresses_owner_or_admin ON "addresses"
  USING (
    current_setting('app.current_user_role', true) = 'admin'
    OR user_id::text = current_setting('app.current_user_id', true)
  );

CREATE POLICY cart_items_owner_or_admin ON "cart_items"
  USING (
    current_setting('app.current_user_role', true) = 'admin'
    OR user_id::text = current_setting('app.current_user_id', true)
  );

CREATE POLICY wishlists_owner_or_admin ON "wishlists"
  USING (
    current_setting('app.current_user_role', true) = 'admin'
    OR user_id::text = current_setting('app.current_user_id', true)
  );

CREATE POLICY orders_owner_or_admin ON "orders"
  USING (
    current_setting('app.current_user_role', true) = 'admin'
    OR user_id::text = current_setting('app.current_user_id', true)
  );

CREATE POLICY order_items_owner_or_admin ON "order_items"
  USING (
    current_setting('app.current_user_role', true) = 'admin'
    OR EXISTS (
      SELECT 1 FROM "orders" o
      WHERE o.id = order_id AND o.user_id::text = current_setting('app.current_user_id', true)
    )
  );

CREATE POLICY payments_owner_or_admin ON "payments"
  USING (
    current_setting('app.current_user_role', true) = 'admin'
    OR EXISTS (
      SELECT 1 FROM "orders" o
      WHERE o.id = order_id AND o.user_id::text = current_setting('app.current_user_id', true)
    )
  );

CREATE POLICY shipments_owner_or_admin ON "shipments"
  USING (
    current_setting('app.current_user_role', true) = 'admin'
    OR EXISTS (
      SELECT 1 FROM "orders" o
      WHERE o.id = order_id AND o.user_id::text = current_setting('app.current_user_id', true)
    )
  );

CREATE POLICY tracking_events_owner_or_admin ON "shipment_tracking_events"
  USING (
    current_setting('app.current_user_role', true) = 'admin'
    OR EXISTS (
      SELECT 1 FROM "orders" o
      WHERE o.id = order_id AND o.user_id::text = current_setting('app.current_user_id', true)
    )
  );

CREATE POLICY return_requests_owner_or_admin ON "return_requests"
  USING (
    current_setting('app.current_user_role', true) = 'admin'
    OR user_id::text = current_setting('app.current_user_id', true)
  );

CREATE POLICY appointments_owner_or_admin ON "bespoke_appointments"
  USING (
    current_setting('app.current_user_role', true) = 'admin'
    OR user_id::text = current_setting('app.current_user_id', true)
  );
