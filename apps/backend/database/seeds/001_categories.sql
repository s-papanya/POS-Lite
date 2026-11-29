-- Default categories. Safe to run more than once.
INSERT INTO categories (name, kind) VALUES
  ('ยอดขาย', 'income'),
  ('รายรับอื่นๆ', 'income'),
  ('วัตถุดิบ', 'expense'),
  ('ค่าแรง', 'expense'),
  ('ค่าเช่า', 'expense'),
  ('ค่าไฟ/ค่าน้ำ', 'expense'),
  ('ค่าแก๊ส', 'expense'),
  ('บรรจุภัณฑ์', 'expense'),
  ('รายจ่ายอื่นๆ', 'expense')
ON CONFLICT (name, kind) DO NOTHING;
