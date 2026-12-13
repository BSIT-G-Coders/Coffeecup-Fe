export type OrderStatus =
  | 'pending'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export interface User {
  id: number;
  name: string;
  email: string;
  created_at?: string;
}

export interface Product {
  id: number;
  name: string;
  description: string | null;
  price: string | number;
  coffee_shop_id: number;
  image_url: string | null;
  created_at?: string;
  updated_at?: string;
  coffee_shop?: CoffeeShop;
}

export interface CoffeeShop {
  id: number;
  user_id: number;
  name: string;
  description: string;
  phone: string | null;
  email: string | null;
  website: string | null;
  image_url: string | null;
  city: string;
  address: string;
  products_count?: number;
  products?: Product[];
  created_at?: string;
  updated_at?: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number | null;
  product_name: string;
  unit_price: string;
  quantity: number;
  subtotal: string;
  product?: Product | null;
}

export interface Order {
  id: number;
  order_number: string;
  user_id: number;
  coffee_shop_id: number;
  status: OrderStatus;
  total_amount: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  coffee_shop?: CoffeeShop;
  user?: Pick<User, 'id' | 'name' | 'email'>;
  items?: OrderItem[];
}

export interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface CartItem {
  productId: number;
  name: string;
  priceCents: number;
  imageUrl: string | null;
  quantity: number;
}

export interface CartState {
  shopId: number | null;
  shopName: string;
  items: CartItem[];
}
