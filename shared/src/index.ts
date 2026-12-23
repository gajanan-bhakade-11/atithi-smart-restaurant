export enum UserRole {
  SUPER_ADMIN = 'SUPER_ADMIN',
  RESTAURANT_ADMIN = 'RESTAURANT_ADMIN',
  MANAGER = 'MANAGER',
  KITCHEN_STAFF = 'KITCHEN_STAFF',
  CUSTOMER = 'CUSTOMER',
}

export enum OrderStatus {
  NEW = 'NEW',
  ACCEPTED = 'ACCEPTED',
  PREPARING = 'PREPARING',
  READY = 'READY',
  SERVED = 'SERVED',
  CANCELLED = 'CANCELLED',
  REJECTED = 'REJECTED',
}

export enum PaymentMethod {
  ONLINE = 'ONLINE',
  PAY_AT_COUNTER = 'PAY_AT_COUNTER',
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED',
  PARTIALLY_REFUNDED = 'PARTIALLY_REFUNDED',
}

export enum TableStatus {
  AVAILABLE = 'AVAILABLE',
  OCCUPIED = 'OCCUPIED',
  RESERVED = 'RESERVED',
  DISABLED = 'DISABLED',
}

export enum OrderPriority {
  NORMAL = 'NORMAL',
  HIGH = 'HIGH',
  RUSH = 'RUSH',
}

export enum ReviewStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  REPORTED = 'REPORTED',
}

export enum CouponType {
  PERCENTAGE = 'PERCENTAGE',
  FIXED = 'FIXED',
}

export enum NotificationChannel {
  WHATSAPP = 'WHATSAPP',
  N8N = 'N8N',
  SOCKET = 'SOCKET',
  SYSTEM = 'SYSTEM',
}

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.NEW]: [OrderStatus.ACCEPTED, OrderStatus.REJECTED, OrderStatus.CANCELLED],
  [OrderStatus.ACCEPTED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  [OrderStatus.PREPARING]: [OrderStatus.READY, OrderStatus.CANCELLED],
  [OrderStatus.READY]: [OrderStatus.SERVED],
  [OrderStatus.SERVED]: [],
  [OrderStatus.CANCELLED]: [],
  [OrderStatus.REJECTED]: [],
};

export const ADMIN_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.RESTAURANT_ADMIN,
  UserRole.MANAGER,
];

export const KITCHEN_ROLES: UserRole[] = [
  UserRole.SUPER_ADMIN,
  UserRole.RESTAURANT_ADMIN,
  UserRole.MANAGER,
  UserRole.KITCHEN_STAFF,
];

export interface OpeningHourEntry {
  day: string;
  hours: string;
  isOpen: boolean;
}

export interface RestaurantConfigDTO {
  _id?: string;
  name: string;
  tagline: string;
  city: string;
  state: string;
  country: string;
  address: string;
  phone: string;
  email: string;
  openingHours: OpeningHourEntry[];
  gstRatePercent: number;
  serviceChargePercent: number;
  currency: string;
  aboutSummary: string;
  whyChoosePoints: Array<{ title: string; description: string }>;
  galleryImages: Array<{ url: string; caption: string }>;
  isContactConfigured: boolean;
  isSampleData: boolean;
  razorpayMode: 'test' | 'live';
  whatsappConnected: boolean;
}

export interface AddOnDTO {
  _id: string;
  name: string;
  description?: string;
  priceInr: number;
  isVeg: boolean;
  isAvailable: boolean;
}

export interface CustomizationGroup {
  name: string;
  required: boolean;
  multiSelect: boolean;
  options: Array<{ label: string; extraPriceInr: number }>;
}

export interface CategoryDTO {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  displayOrder: number;
  isActive: boolean;
  isSampleData?: boolean;
}

export interface FoodItemDTO {
  _id: string;
  name: string;
  slug: string;
  description: string;
  categoryId: string | CategoryDTO;
  priceInr: number;
  imageUrl: string;
  isVeg: boolean;
  isAvailable: boolean;
  preparationTimeMins: number;
  isPopular: boolean;
  isRecommended: boolean;
  spiceLevel?: 'MILD' | 'MEDIUM' | 'SPICY' | 'NONE';
  addOns: AddOnDTO[];
  customizationOptions: CustomizationGroup[];
  tags: string[];
  isSampleData?: boolean;
}

export interface OrderJourneyStep {
  status: OrderStatus;
  label: string;
  completed: boolean;
  current: boolean;
  timestamp?: string;
}

export const SOCKET_EVENTS = {
  JOIN_KITCHEN: 'join:kitchen',
  JOIN_ADMIN: 'join:admin',
  JOIN_ORDER: 'join:order',
  JOIN_TABLE: 'join:table',
  ORDER_CREATED: 'order:created',
  ORDER_UPDATED: 'order:updated',
  ORDER_STATUS_CHANGED: 'order:status_changed',
  PAYMENT_UPDATED: 'payment:updated',
  TABLE_UPDATED: 'table:updated',
  LOW_STOCK_ALERT: 'inventory:low_stock',
  NEW_REVIEW: 'review:created',
} as const;
