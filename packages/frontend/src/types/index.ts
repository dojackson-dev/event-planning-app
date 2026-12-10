// Enums
export enum UserRole {
  ADMIN = 'admin',
  AFFILIATE = 'affiliate',
  ARTIST = 'artist',
  ASSOCIATE = 'associate',
  CUSTOMER = 'customer',
  OWNER = 'owner',
  PLANNER = 'planner',
  PROMOTER = 'promoter',
  STAFF = 'staff',
  VENDOR = 'vendor',
}

export enum EventStatus {
  DRAFT = 'draft',
  SCHEDULED = 'scheduled',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum BookingStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  CANCELLED = 'cancelled',
}

export enum ClientStatus {
  CONTACTED_BY_PHONE = 'contacted_by_phone',
  WALKTHROUGH_COMPLETED = 'walkthrough_completed',
  BOOKED = 'booked',
  DEPOSIT_PAID = 'deposit_paid',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export enum EventType {
  WEDDING_RECEPTION = 'wedding_reception',
  BIRTHDAY_PARTY = 'birthday_party',
  RETIREMENT = 'retirement',
  ANNIVERSARY = 'anniversary',
  BABY_SHOWER = 'baby_shower',
  CORPORATE_EVENT = 'corporate_event',
  FUNDRAISER_GALA = 'fundraiser_gala',
  CONCERT_SHOW = 'concert_show',
  CONFERENCE_MEETING = 'conference_meeting',
  WORKSHOP = 'workshop',
  QUINCEANERA = 'quinceanera',
  SWEET_16 = 'sweet_16',
  PROM_FORMAL = 'prom_formal',
  FAMILY_REUNION = 'family_reunion',
  MEMORIAL_SERVICE = 'memorial_service',
  PRODUCT_LAUNCH = 'product_launch',
  HOLIDAY_PARTY = 'holiday_party',
  ENGAGEMENT_PARTY = 'engagement_party',
  GRADUATION_PARTY = 'graduation_party',
}

export enum PaymentStatus {
  PENDING = 'pending',
  PAID = 'paid',
  REFUNDED = 'refunded',
}

export enum ContractStatus {
  DRAFT = 'draft',
  SENT = 'sent',
  SIGNED = 'signed',
  CANCELLED = 'cancelled',
  VOIDED = 'voided',
}

export enum InsuranceStatus {
  NOT_REQUIRED = 'not_required',
  REQUESTED = 'requested',
  RECEIVED = 'received',
  VERIFIED = 'verified',
  EXPIRED = 'expired',
}

export enum ItemType {
  SETUP = 'setup',
  CATERING = 'catering',
  ENTERTAINMENT = 'entertainment',
}

export enum InvoiceStatus {
  DRAFT = 'draft',
  SENT = 'sent',
  PARTIAL = 'partial',
  PAID = 'paid',
  OVERDUE = 'overdue',
  CANCELLED = 'cancelled',
}

export enum ServiceItemCategory {
  FACILITY_RENTAL = 'facility_rental',
  SECURITY_DEPOSIT = 'security_deposit',
  SOUND_SYSTEM = 'sound_system',
  AV_EQUIPMENT = 'av_equipment',
  PLANNING_SERVICES = 'planning_services',
  ADDITIONAL_TIME = 'additional_time',
  HOSTING_SERVICES = 'hosting_services',
  CATERING = 'catering',
  BAR_SERVICES = 'bar_services',
  SECURITY_SERVICES = 'security_services',
  DECORATIONS = 'decorations',
  SALES_TAX = 'sales_tax',
  ITEMS = 'items',
  FURNITURE = 'furniture',
  MISC = 'misc',
}

export enum DiscountType {
  NONE = 'none',
  PERCENTAGE = 'percentage',
  FIXED = 'fixed',
}

// User
export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  role: UserRole
  roles?: UserRole[]       // All roles this user has (multi-role support)
  phone?: string
  smsOptIn?: boolean
  smsOptInAt?: string
  smsOptOutAt?: string
  preferredContact?: 'phone' | 'email' | 'text'
  ownerId?: string // For customers/planners/staff - references their owner
  tenantId?: string // Only for owners who host their website with us (optional)
  createdAt: string
  updatedAt: string
}

// Tenant - Represents owners who host their website with us
export interface Tenant {
  id: string
  name: string // Business/Venue name
  subdomain: string // Subdomain for hosted website
  ownerId: string // Reference to the owner user
  customDomain?: string // Optional custom domain
  subscriptionStatus: string // active, suspended, cancelled, trial
  websiteSettings?: string // JSON string of website customization
  createdAt: string
  updatedAt: string
}
// Event
export interface Event {
  id: string
  name: string
  clientName?: string
  intakeEventName?: string
  description?: string
  date: string
  startTime?: string
  endTime?: string
  venue?: string
  venueId?: string
  location?: string
  maxGuests?: number
  ownerId: string
  status: EventStatus
  budget?: number
  notes?: string
  specialRequirements?: string
  createdAt: string
  updatedAt: string
}

// Booking
export interface Booking {
  id: string
  userId: string
  eventId: string
  status: BookingStatus
  clientStatus: ClientStatus
  // Snake_case aliases returned directly from backend
  client_status?: string
  client_confirmation_status?: 'pending' | 'confirmed' | 'rejected' | null
  payment_status?: string
  contact_name?: string
  contact_email?: string
  contact_phone?: string
  total_amount?: number
  deposit_amount?: number
  totalPrice: number
  deposit: number
  paymentStatus: PaymentStatus
  totalAmountPaid: number
  contractId?: string
  insuranceId?: string
  doorListId?: string
  createdAt: string
  updatedAt: string
  user?: User
  event?: Event
  bookingItems?: BookingItem[]
  contract?: Contract
  insurance?: Insurance
  doorList?: DoorList
}

// Item
export interface Item {
  id: string
  name: string
  description?: string
  category: string
  default_price: number
  is_active: boolean
  sort_order?: number
  image_url?: string | null
  owner_id?: string | null
  created_at: string
  updated_at: string
}

// BookingItem
export interface BookingItem {
  id: string
  bookingId: string
  itemId: string
  quantity: number
  customPrice?: number
  item?: Item
}

// Payment
export interface Payment {
  id: string
  bookingId: string
  amount: number
  currency: string
  status: PaymentStatus
  stripePaymentIntentId?: string
  createdAt: string
  updatedAt: string
}

// Invoice
export interface Invoice {
  id: string
  invoice_number: string
  owner_id?: string
  booking_id?: string // Made optional to support quotes without bookings
  intake_form_id?: string // New: Link to intake form for quotes
  booking?: Booking
  intake_form?: any // Optional populated intake form data
  client_name?: string
  client_email?: string
  client_phone?: string
  client_address?: string
  subtotal: number
  tax_amount: number
  tax_rate: number
  discount_amount: number
  total_amount: number
  amount_paid: number
  amount_due: number
  status: InvoiceStatus
  issue_date: string
  due_date: string
  paid_date?: string
  notes?: string
  terms?: string
  deposit_percentage?: number
  deposit_due_days_before?: number
  final_payment_due_days_before?: number
  public_token?: string
  items: InvoiceItem[]
  created_at: string
  updated_at: string
}

// InvoiceItem
export interface InvoiceItem {
  id: string
  invoice_id: string
  service_item_id?: string // New: Link to service item from catalog
  service_item?: ServiceItem // Optional populated service item data
  description: string
  quantity: number
  standard_price: number // Original/standard price
  unit_price: number // Actual price being charged
  subtotal: number // quantity * unit_price (before item discount)
  discount_type: DiscountType
  discount_value: number // Percentage or fixed amount
  discount_amount: number // Calculated discount
  amount: number // Final amount after discount
  sort_order: number
  item_type?: 'revenue' | 'expense'
  vendor_booking_id?: string | null
}

// Estimate
export enum EstimateStatus {
  DRAFT = 'draft',
  SENT = 'sent',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  EXPIRED = 'expired',
  CONVERTED = 'converted',
}

export interface EstimateItem {
  id: string
  estimate_id: string
  service_item_id?: string
  service_item?: ServiceItem
  description: string
  quantity: number
  standard_price: number
  unit_price: number
  subtotal: number
  discount_type: DiscountType
  discount_value: number
  discount_amount: number
  amount: number
  sort_order: number
}

export interface Estimate {
  id: string
  estimate_number: string
  owner_id?: string
  booking_id?: string
  intake_form_id?: string
  booking?: Booking
  intake_form?: any
  subtotal: number
  tax_amount: number
  tax_rate: number
  discount_amount: number
  total_amount: number
  status: EstimateStatus
  issue_date: string
  expiration_date: string
  approved_date?: string
  rejected_date?: string
  converted_invoice_id?: string
  converted_at?: string
  notes?: string
  terms?: string
  items: EstimateItem[]
  created_at: string
  updated_at: string
}

// ServiceItem
export interface ServiceItem {
  id: string
  name: string
  description: string
  category: ServiceItemCategory
  defaultPrice: number
  isActive: boolean
  sortOrder: number
  tenantId?: string
  createdAt: string
  updatedAt: string
}

// Contract
export interface Contract {
  id: string
  contractNumber: string
  ownerId: string
  owner?: User
  clientId: string
  client?: User
  bookingId?: string
  booking?: Booking
  title: string
  description?: string
  fileUrl: string
  fileName?: string
  fileSize?: number
  status: ContractStatus
  sentDate?: string
  signedDate?: string
  signatureData?: string
  signerName?: string
  signerIpAddress?: string
  notes?: string
  createdAt: string
  updatedAt: string
}

// Insurance
export interface Insurance {
  id: string
  bookingId: string
  provided: boolean
  certificateUpload?: string
  verifiedAt?: string
  createdAt: string
  updatedAt: string
}

// DoorList
export interface DoorList {
  id: string
  bookingId: string
  hostess?: string
  upload?: string
  deadline?: string
  vipNotes?: string
  parkingDetails?: string
  createdAt: string
  updatedAt: string
}

// SecurityAssignment
export interface SecurityAssignment {
  id: string
  bookingId: string
  name: string
  phone: string
  arrivalTime: string
  notes?: string
  createdAt: string
  updatedAt: string
}

// Message
export interface Message {
  id: string
  bookingId: string
  senderId: string
  content: string
  timestamp: string
  sender?: User
}

// Reminder
export interface Reminder {
  id: string
  bookingId: string
  type: 'email' | 'sms'
  message: string
  scheduledAt: string
  sentAt?: string
}

// Security
export interface Security {
  id: string
  name: string
  phone: string
  eventId?: string
  event?: Event
  arrivalTime?: string
  createdAt: string
  updatedAt: string
}

// Guest List
export interface GuestList {
  id: number
  clientId: number
  client?: User
  eventId: number
  event?: Event
  maxGuestsPerPerson: number
  accessCode: string
  shareToken: string
  arrivalToken: string
  isLocked: boolean
  guests?: Guest[]
  createdAt: string
  updatedAt: string
}

// Guest
export interface Guest {
  id: number
  guestListId: number
  guestList?: GuestList
  name: string
  phone: string
  plusOneCount: number
  hasArrived: boolean
  isVip: boolean
  arrivedAt?: string
  createdAt: string
  updatedAt: string
}

// Message
export interface Message {
  id: string
  recipientPhone: string
  recipientName: string
  recipientType: 'client' | 'guest' | 'security' | 'custom'
  userId?: string
  user?: User
  eventId?: string
  event?: Event
  messageType: 'reminder' | 'invoice' | 'confirmation' | 'update' | 'support' | 'announcement' | 'custom'
  content: string
  status: 'pending' | 'sent' | 'delivered' | 'failed'
  twilioSid?: string
  errorMessage?: string
  sentAt?: string
  createdAt: string
}

// Message Template
export interface MessageTemplate {
  id: string
  name: string
  messageType: 'reminder' | 'invoice' | 'confirmation' | 'update' | 'support' | 'announcement' | 'custom'
  content: string
  isActive: boolean
  sendBeforeDays?: number
  sendTime?: string
  repeatIntervalDays?: number
  recipientType: 'client' | 'guest' | 'security' | 'all'
  autoSend: boolean
  createdAt: string
  updatedAt: string
}

// Scheduled Message
export interface ScheduledMessage {
  id: number
  eventId: number
  event?: Event
  templateId?: number
  template?: MessageTemplate
  recipientType: 'client' | 'guest' | 'security' | 'all'
  content: string
  scheduledFor: string
  status: 'pending' | 'sent' | 'cancelled' | 'failed'
  messageId?: number
  sentAt?: string
  errorMessage?: string
  createdAt: string
}

// Auth
export interface AuthResponse {
  access_token: string
  refresh_token?: string
  user: User
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface RegisterData {
  email: string
  password: string
  firstName: string
  lastName: string
  role: UserRole
  tenantId?: string
}

// Notification Types
export enum NotificationType {
  EVENT_UPCOMING = 'event_upcoming',
  EVENT_TODAY = 'event_today',
  NEW_CLIENT = 'new_client',
  NEW_BOOKING = 'new_booking',
  PAYMENT_RECEIVED = 'payment_received',
  PAYMENT_OVERDUE = 'payment_overdue',
  CONTRACT_SIGNED = 'contract_signed',
  CONTRACT_SENT = 'contract_sent',
  MESSAGE_RECEIVED = 'message_received',
  INVOICE_OVERDUE = 'invoice_overdue',
  GUEST_LIST_UPDATE = 'guest_list_update',
  SYSTEM = 'system',
}

export interface Notification {
  id: string
  type: NotificationType
  title: string
  message: string
  read: boolean
  link?: string
  eventId?: string
  event?: Event
  bookingId?: string
  booking?: Booking
  clientId?: string
  createdAt: string
}
