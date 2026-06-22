CREATE TABLE IF NOT EXISTS profiles (
  email text PRIMARY KEY,
  full_name text NOT NULL,
  role text NOT NULL CHECK (role IN ('customer', 'staff', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS menu_items (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  price numeric(10, 2) NOT NULL CHECK (price >= 0),
  category text NOT NULL CHECK (category IN ('Starters', 'Mains', 'Desserts', 'Beverages')),
  image_url text NOT NULL,
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS restaurant_tables (
  id text PRIMARY KEY,
  number text NOT NULL UNIQUE,
  capacity integer NOT NULL CHECK (capacity > 0),
  type text NOT NULL CHECK (type IN ('booth', 'standard', 'outdoor')),
  position_x numeric(5, 2) NOT NULL CHECK (position_x >= 0 AND position_x <= 100),
  position_y numeric(5, 2) NOT NULL CHECK (position_y >= 0 AND position_y <= 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS orders (
  id text PRIMARY KEY,
  customer_name text NOT NULL,
  customer_email text NOT NULL REFERENCES profiles(email) ON UPDATE CASCADE,
  status text NOT NULL CHECK (status IN ('pending', 'preparing', 'ready', 'out-for-delivery', 'delivered', 'cancelled')),
  total numeric(10, 2) NOT NULL CHECK (total >= 0),
  type text NOT NULL CHECK (type IN ('dine-in', 'takeaway', 'delivery')),
  table_number text,
  delivery_address text,
  delivery_phone text,
  delivery_notes text,
  estimated_delivery timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  id bigserial PRIMARY KEY,
  order_id text NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  menu_item_snapshot jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS reservations (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  date date NOT NULL,
  reservation_time time NOT NULL,
  guests integer NOT NULL CHECK (guests > 0),
  status text NOT NULL CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  table_id text REFERENCES restaurant_tables(id) ON DELETE SET NULL ON UPDATE CASCADE,
  table_number text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders (lower(customer_email));
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_reservations_email ON reservations (lower(email));
CREATE INDEX IF NOT EXISTS idx_reservations_date_table ON reservations (date, table_id);

INSERT INTO profiles (email, full_name, role) VALUES
  ('admin@flavore.com', 'General Manager (Admin)', 'admin'),
  ('staff@flavore.com', 'Chef de Cuisine (Staff)', 'staff'),
  ('customer@flavore.com', 'John Doe', 'customer')
ON CONFLICT (email) DO NOTHING;

INSERT INTO restaurant_tables (id, number, capacity, type, position_x, position_y) VALUES
  ('t1', '1', 2, 'standard', 20, 20),
  ('t2', '2', 2, 'standard', 40, 20),
  ('t3', '3', 4, 'booth', 60, 20),
  ('t4', '4', 4, 'booth', 80, 20),
  ('t5', '5', 6, 'standard', 20, 50),
  ('t6', '6', 4, 'standard', 40, 50),
  ('t7', '7', 2, 'standard', 60, 50),
  ('t8', '8', 2, 'standard', 80, 50),
  ('t9', '9', 8, 'booth', 20, 80),
  ('t10', '10', 4, 'standard', 50, 80),
  ('t11', '11', 2, 'outdoor', 80, 80),
  ('t12', '12', 2, 'outdoor', 90, 80)
ON CONFLICT (id) DO NOTHING;

INSERT INTO menu_items (id, name, description, price, category, image_url, is_available) VALUES
  (
    'm1',
    'Truffle Parmesan Fries',
    'Crispy hand-cut fries tossed in white truffle oil, grated parmesan cheese, and fresh parsley, served with garlic aioli.',
    12.00,
    'Starters',
    'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&q=80&w=600',
    true
  ),
  (
    'm2',
    'Heirloom Tomato Bruschetta',
    'Grilled sourdough rubbed with garlic, topped with diced heirloom tomatoes, fresh basil, balsamic glaze, and extra virgin olive oil.',
    14.00,
    'Starters',
    'https://images.unsplash.com/photo-1572656631137-7935297eff55?auto=format&fit=crop&q=80&w=600',
    true
  ),
  (
    'm3',
    'Pan-Seared Atlantic Salmon',
    'Crispy skin salmon served over creamy saffron risotto, roasted asparagus, and finished with a lemon-herb butter sauce.',
    32.00,
    'Mains',
    'https://images.unsplash.com/photo-1580476262798-bddd9f4b7369?auto=format&fit=crop&q=80&w=600',
    true
  ),
  (
    'm4',
    'Prime Grilled Ribeye Steak',
    '12oz prime ribeye steak grilled to perfection, served with garlic mashed potatoes, roasted broccolini, and red wine reduction.',
    38.00,
    'Mains',
    'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&q=80&w=600',
    true
  ),
  (
    'm5',
    'Classic Espresso Tiramisu',
    'Layers of espresso-soaked ladyfingers, velvety mascarpone cream, and dark cocoa powder dusting.',
    10.00,
    'Desserts',
    'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&q=80&w=600',
    true
  ),
  (
    'm6',
    'Warm Chocolate Lava Cake',
    'Rich chocolate cake with a molten liquid center, served with vanilla bean gelato and fresh raspberry compote.',
    11.00,
    'Desserts',
    'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&q=80&w=600',
    true
  ),
  (
    'm7',
    'Artisanal Blackberry Lemonade',
    'Freshly squeezed lemon juice, muddled wild blackberries, organic simple syrup, and sparkling water.',
    6.50,
    'Beverages',
    'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&q=80&w=600',
    true
  ),
  (
    'm8',
    'Hibiscus Peach Iced Tea',
    'Cold-brewed organic hibiscus tea infused with fresh peach puree and mint leaves.',
    6.00,
    'Beverages',
    'https://images.unsplash.com/photo-1497534446932-c925b458314e?auto=format&fit=crop&q=80&w=600',
    true
  )
ON CONFLICT (id) DO NOTHING;
