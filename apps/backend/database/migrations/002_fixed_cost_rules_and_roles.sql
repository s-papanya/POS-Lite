-- Fixed costs: percentage-of-sales costs (e.g. rent charged as a commission on the day's sales)
-- and daily costs that only count on days the store is open (has income that day).

ALTER TABLE fixed_costs DROP CONSTRAINT IF EXISTS fixed_costs_period_check;
ALTER TABLE fixed_costs ADD CONSTRAINT fixed_costs_period_check
  CHECK (period IN ('daily', 'monthly', 'percent_of_sales'));

ALTER TABLE fixed_costs ALTER COLUMN amount DROP NOT NULL;
ALTER TABLE fixed_costs ADD COLUMN rate NUMERIC(5, 2) CHECK (rate > 0 AND rate <= 100);
ALTER TABLE fixed_costs ADD COLUMN open_days_only BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE fixed_costs ADD CONSTRAINT fixed_costs_value_check CHECK (
  (period IN ('daily', 'monthly') AND amount IS NOT NULL AND rate IS NULL)
  OR (period = 'percent_of_sales' AND rate IS NOT NULL AND amount IS NULL)
);

-- Staff are not paid on days the store is closed.
UPDATE fixed_costs SET open_days_only = TRUE WHERE period = 'daily';

-- Roles: admins manage stores, settings and accounts; members record entries and view reports.
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member'));
ALTER TABLE users ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;

-- Every existing account could already do everything, so keep them as admins.
UPDATE users SET role = 'admin';
