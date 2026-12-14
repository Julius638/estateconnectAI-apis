import {
  AllowNull,
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  Default,
  ForeignKey,
  HasMany,
  HasOne,
  Index,
  Model,
  PrimaryKey,
  Table,
  Unique,
  UpdatedAt,
} from "sequelize-typescript";

export enum UserStatus {
  ACTIVE = "ACTIVE",
  PENDING = "PENDING",
  SUSPENDED = "SUSPENDED",
}

export enum CompanyStatus {
  ACTIVE = "ACTIVE",
  SUSPENDED = "SUSPENDED",
  PENDING = "PENDING",
}

export enum MemberRole {
  OWNER = "OWNER",
  ADMIN = "ADMIN",
  AGENT = "AGENT",
}

export enum MemberStatus {
  ACTIVE = "ACTIVE",
  INVITED = "INVITED",
  SUSPENDED = "SUSPENDED",
}

export enum ListingStatus {
  DRAFT = "DRAFT",
  PUBLISHED = "PUBLISHED",
  ARCHIVED = "ARCHIVED",
}

export enum AvailabilityStatus {
  AVAILABLE = "AVAILABLE",
  RESERVED = "RESERVED",
  RENTED = "RENTED",
  SOLD = "SOLD",
}

export const PropertyType = {
  APARTMENT: "APARTMENT",
  HOUSE: "HOUSE",
  DUPLEX: "DUPLEX",
  LAND: "LAND",
  COMMERCIAL: "COMMERCIAL",
  SHORTLET: "SHORTLET",
  OTHER: "OTHER",
} as const;
export type PropertyType = (typeof PropertyType)[keyof typeof PropertyType];

export const TransactionType = {
  RENT: "RENT",
  SALE: "SALE",
  LEASE: "LEASE",
} as const;
export type TransactionType =
  (typeof TransactionType)[keyof typeof TransactionType];

export enum LeadStatus {
  NEW = "NEW",
  CONTACTED = "CONTACTED",
  QUALIFIED = "QUALIFIED",
  INSPECTION_SCHEDULED = "INSPECTION_SCHEDULED",
  CONVERTED = "CONVERTED",
  LOST = "LOST",
}

export enum ConversationChannel {
  WEBSITE = "WEBSITE",
  WHATSAPP = "WHATSAPP",
}

export enum ConversationMode {
  VISUAL = "VISUAL",
  VOICE = "VOICE",
  TEXT = "TEXT",
}

export enum ConversationStatus {
  OPEN = "OPEN",
  WAITING_FOR_AGENT = "WAITING_FOR_AGENT",
  HUMAN_HANDOVER = "HUMAN_HANDOVER",
  CLOSED = "CLOSED",
}

export enum SenderType {
  CUSTOMER = "CUSTOMER",
  AI = "AI",
  AGENT = "AGENT",
  SYSTEM = "SYSTEM",
}

export enum MessageType {
  TEXT = "TEXT",
  AUDIO = "AUDIO",
  TRANSCRIPT = "TRANSCRIPT",
  IMAGE = "IMAGE",
  SYSTEM = "SYSTEM",
}

export enum AppointmentStatus {
  PENDING = "PENDING",
  CONFIRMED = "CONFIRMED",
  COMPLETED = "COMPLETED",
  CANCELLED = "CANCELLED",
  NO_SHOW = "NO_SHOW",
}

export interface AiWorkingDay {
  enabled: boolean;
  start: string;
  end: string;
}

export interface AiWorkingHours {
  monday: AiWorkingDay;
  tuesday: AiWorkingDay;
  wednesday: AiWorkingDay;
  thursday: AiWorkingDay;
  friday: AiWorkingDay;
  saturday: AiWorkingDay;
  sunday: AiWorkingDay;
}

export interface AiEscalationSettings {
  enabled: boolean;
  message: string;
}

@Table({
  tableName: "users",
  timestamps: true,
  createdAt: "createdAt",
  updatedAt: "updatedAt",
})
export class User extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.CHAR(36) })
  declare id: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare name: string;

  @Unique
  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare email: string;

  @AllowNull(false)
  @Column({ field: "password_hash", type: DataType.STRING(191) })
  declare passwordHash: string;

  @Default(UserStatus.ACTIVE)
  @AllowNull(false)
  @Column({ type: DataType.ENUM(...Object.values(UserStatus)) })
  declare status: UserStatus;

  @AllowNull
  @Column({ field: "email_verified_at", type: DataType.DATE(3) })
  declare emailVerifiedAt: Date | null;

  @CreatedAt
  @Column({ field: "created_at", type: DataType.DATE(3) })
  declare createdAt: Date;

  @UpdatedAt
  @Column({ field: "updated_at", type: DataType.DATE(3) })
  declare updatedAt: Date;

  @HasMany(() => CompanyMember, { foreignKey: "userId", as: "memberships" })
  declare memberships: CompanyMember[];

  @HasMany(() => Lead, { foreignKey: "assignedAgentId", as: "assignedLeads" })
  declare assignedLeads: Lead[];
}

@Table({
  tableName: "companies",
  timestamps: true,
  createdAt: "createdAt",
  updatedAt: "updatedAt",
})
export class Company extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.CHAR(36) })
  declare id: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare name: string;

  @Unique
  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare slug: string;

  @AllowNull
  @Column({ type: DataType.STRING(191) })
  declare email: string | null;

  @AllowNull
  @Column({ type: DataType.STRING(191) })
  declare phone: string | null;

  @AllowNull
  @Column({ type: DataType.STRING(191) })
  declare address: string | null;

  @AllowNull
  @Column({ type: DataType.STRING(191) })
  declare city: string | null;

  @AllowNull
  @Column({ type: DataType.STRING(191) })
  declare state: string | null;

  @Default("Nigeria")
  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare country: string;

  @Default("Africa/Lagos")
  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare timezone: string;

  @Default(CompanyStatus.ACTIVE)
  @AllowNull(false)
  @Column({ type: DataType.ENUM(...Object.values(CompanyStatus)) })
  declare status: CompanyStatus;

  @CreatedAt
  @Column({ field: "created_at", type: DataType.DATE(3) })
  declare createdAt: Date;

  @UpdatedAt
  @Column({ field: "updated_at", type: DataType.DATE(3) })
  declare updatedAt: Date;

  @HasMany(() => CompanyMember, { foreignKey: "companyId", as: "members" })
  declare members: CompanyMember[];

  @HasMany(() => Property, { foreignKey: "companyId", as: "properties" })
  declare properties: Property[];

  @HasMany(() => Lead, { foreignKey: "companyId", as: "leads" })
  declare leads: Lead[];

  @HasMany(() => Conversation, { foreignKey: "companyId", as: "conversations" })
  declare conversations: Conversation[];

  @HasMany(() => Appointment, { foreignKey: "companyId", as: "appointments" })
  declare appointments: Appointment[];

  @HasOne(() => AiSettings, { foreignKey: "companyId", as: "aiSettings" })
  declare aiSettings: AiSettings | null;
}

@Table({ tableName: "company_members", timestamps: false })
export class CompanyMember extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.CHAR(36) })
  declare id: string;

  @Index({ name: "company_members_company_id_user_id_key", unique: true })
  @ForeignKey(() => Company)
  @AllowNull(false)
  @Column({ field: "company_id", type: DataType.CHAR(36) })
  declare companyId: string;

  @Index({ name: "company_members_company_id_user_id_key", unique: true })
  @ForeignKey(() => User)
  @AllowNull(false)
  @Column({ field: "user_id", type: DataType.CHAR(36) })
  declare userId: string;

  @Default(MemberRole.AGENT)
  @AllowNull(false)
  @Column({ type: DataType.ENUM(...Object.values(MemberRole)) })
  declare role: MemberRole;

  @Default(MemberStatus.ACTIVE)
  @AllowNull(false)
  @Column({ type: DataType.ENUM(...Object.values(MemberStatus)) })
  declare status: MemberStatus;

  @Default(DataType.NOW)
  @Column({ field: "joined_at", type: DataType.DATE(3) })
  declare joinedAt: Date;

  @BelongsTo(() => Company, {
    foreignKey: "companyId",
    as: "company",
    onDelete: "CASCADE",
  })
  declare company: Company;

  @BelongsTo(() => User, {
    foreignKey: "userId",
    as: "user",
    onDelete: "CASCADE",
  })
  declare user: User;
}

@Table({
  tableName: "company_invitations",
  timestamps: true,
  createdAt: "createdAt",
  updatedAt: "updatedAt",
})
export class CompanyInvitation extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.CHAR(36) })
  declare id: string;

  @ForeignKey(() => Company)
  @AllowNull(false)
  @Column({ field: "company_id", type: DataType.CHAR(36) })
  declare companyId: string;

  @ForeignKey(() => User)
  @AllowNull(false)
  @Column({ field: "invited_by_user_id", type: DataType.CHAR(36) })
  declare invitedByUserId: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare email: string;

  @AllowNull(false)
  @Column({
    type: DataType.ENUM(MemberRole.ADMIN, MemberRole.AGENT),
  })
  declare role: MemberRole.ADMIN | MemberRole.AGENT;

  @Unique
  @AllowNull(false)
  @Column({ field: "token_hash", type: DataType.CHAR(64) })
  declare tokenHash: string;

  @AllowNull(false)
  @Column({ field: "expires_at", type: DataType.DATE(3) })
  declare expiresAt: Date;

  @AllowNull
  @Column({ field: "accepted_at", type: DataType.DATE(3) })
  declare acceptedAt: Date | null;

  @CreatedAt
  @Column({ field: "created_at", type: DataType.DATE(3) })
  declare createdAt: Date;

  @UpdatedAt
  @Column({ field: "updated_at", type: DataType.DATE(3) })
  declare updatedAt: Date;
}

@Table({
  tableName: "properties",
  timestamps: true,
  createdAt: "createdAt",
  updatedAt: "updatedAt",
})
export class Property extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.CHAR(36) })
  declare id: string;

  @ForeignKey(() => Company)
  @AllowNull(false)
  @Column({ field: "company_id", type: DataType.CHAR(36) })
  declare companyId: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare title: string;

  @AllowNull
  @Column({ type: DataType.TEXT })
  declare description: string | null;

  @AllowNull(false)
  @Column({
    field: "property_type",
    type: DataType.ENUM(...Object.values(PropertyType)),
  })
  declare propertyType: PropertyType;

  @AllowNull(false)
  @Column({
    field: "transaction_type",
    type: DataType.ENUM(...Object.values(TransactionType)),
  })
  declare transactionType: TransactionType;

  @AllowNull(false)
  @Column({ type: DataType.DECIMAL(15, 2) })
  declare price: string;

  @Default("NGN")
  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare currency: string;

  @AllowNull
  @Column({ field: "payment_frequency", type: DataType.STRING(191) })
  declare paymentFrequency: string | null;

  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare state: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare city: string;

  @AllowNull
  @Column({ type: DataType.STRING(191) })
  declare area: string | null;

  @AllowNull
  @Column({ type: DataType.STRING(191) })
  declare address: string | null;

  @AllowNull
  @Column({ type: DataType.INTEGER })
  declare bedrooms: number | null;

  @AllowNull
  @Column({ type: DataType.INTEGER })
  declare bathrooms: number | null;

  @AllowNull
  @Column({ type: DataType.INTEGER })
  declare toilets: number | null;

  @Default(ListingStatus.DRAFT)
  @AllowNull(false)
  @Column({
    field: "listing_status",
    type: DataType.ENUM(...Object.values(ListingStatus)),
  })
  declare listingStatus: ListingStatus;

  @Default(AvailabilityStatus.AVAILABLE)
  @AllowNull(false)
  @Column({
    field: "availability_status",
    type: DataType.ENUM(...Object.values(AvailabilityStatus)),
  })
  declare availabilityStatus: AvailabilityStatus;

  @CreatedAt
  @Column({ field: "created_at", type: DataType.DATE(3) })
  declare createdAt: Date;

  @UpdatedAt
  @Column({ field: "updated_at", type: DataType.DATE(3) })
  declare updatedAt: Date;

  @BelongsTo(() => Company, {
    foreignKey: "companyId",
    as: "company",
    onDelete: "CASCADE",
  })
  declare company: Company;

  @HasMany(() => Lead, { foreignKey: "propertyId", as: "leads" })
  declare leads: Lead[];

  @HasMany(() => Appointment, { foreignKey: "propertyId", as: "appointments" })
  declare appointments: Appointment[];

  @HasMany(() => CustomerFavorite, {
    foreignKey: "propertyId",
    as: "customerFavorites",
  })
  declare customerFavorites: CustomerFavorite[];
}

@Table({
  tableName: "leads",
  timestamps: true,
  createdAt: "createdAt",
  updatedAt: "updatedAt",
})
export class Lead extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.CHAR(36) })
  declare id: string;

  @ForeignKey(() => Company)
  @AllowNull(false)
  @Column({ field: "company_id", type: DataType.CHAR(36) })
  declare companyId: string;

  @AllowNull(false)
  @Column({ field: "full_name", type: DataType.STRING(191) })
  declare fullName: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare phone: string;

  @AllowNull
  @Column({ type: DataType.STRING(191) })
  declare email: string | null;

  @AllowNull
  @Column({ field: "preferred_channel", type: DataType.STRING(191) })
  declare preferredChannel: string | null;

  @AllowNull
  @Column({ field: "budget_min", type: DataType.DECIMAL(15, 2) })
  declare budgetMin: string | null;

  @AllowNull
  @Column({ field: "budget_max", type: DataType.DECIMAL(15, 2) })
  declare budgetMax: string | null;

  @AllowNull
  @Column({
    field: "property_type",
    type: DataType.ENUM(...Object.values(PropertyType)),
  })
  declare propertyType: PropertyType | null;

  @AllowNull
  @Column({
    field: "transaction_type",
    type: DataType.ENUM(...Object.values(TransactionType)),
  })
  declare transactionType: TransactionType | null;

  @AllowNull
  @Column({ field: "preferred_location", type: DataType.STRING(191) })
  declare preferredLocation: string | null;

  @AllowNull
  @Column({ type: DataType.INTEGER })
  declare bedrooms: number | null;

  @Default(LeadStatus.NEW)
  @AllowNull(false)
  @Column({ type: DataType.ENUM(...Object.values(LeadStatus)) })
  declare status: LeadStatus;

  @ForeignKey(() => User)
  @AllowNull
  @Column({ field: "assigned_agent_id", type: DataType.CHAR(36) })
  declare assignedAgentId: string | null;

  @ForeignKey(() => Property)
  @AllowNull
  @Column({ field: "property_id", type: DataType.CHAR(36) })
  declare propertyId: string | null;

  @CreatedAt
  @Column({ field: "created_at", type: DataType.DATE(3) })
  declare createdAt: Date;

  @UpdatedAt
  @Column({ field: "updated_at", type: DataType.DATE(3) })
  declare updatedAt: Date;

  @BelongsTo(() => Company, {
    foreignKey: "companyId",
    as: "company",
    onDelete: "CASCADE",
  })
  declare company: Company;

  @BelongsTo(() => User, {
    foreignKey: "assignedAgentId",
    as: "assignedAgent",
    onDelete: "SET NULL",
  })
  declare assignedAgent: User | null;

  @BelongsTo(() => Property, {
    foreignKey: "propertyId",
    as: "property",
    onDelete: "SET NULL",
  })
  declare property: Property | null;

  @HasMany(() => Conversation, { foreignKey: "leadId", as: "conversations" })
  declare conversations: Conversation[];

  @HasMany(() => Appointment, { foreignKey: "leadId", as: "appointments" })
  declare appointments: Appointment[];
}

@Table({ tableName: "conversations", timestamps: false })
export class Conversation extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.CHAR(36) })
  declare id: string;

  @ForeignKey(() => Company)
  @AllowNull(false)
  @Column({ field: "company_id", type: DataType.CHAR(36) })
  declare companyId: string;

  @ForeignKey(() => Lead)
  @AllowNull
  @Column({ field: "lead_id", type: DataType.CHAR(36) })
  declare leadId: string | null;

  @AllowNull(false)
  @Column({ type: DataType.ENUM(...Object.values(ConversationChannel)) })
  declare channel: ConversationChannel;

  @Default(ConversationMode.TEXT)
  @AllowNull(false)
  @Column({ type: DataType.ENUM(...Object.values(ConversationMode)) })
  declare mode: ConversationMode;

  @Default(ConversationStatus.OPEN)
  @AllowNull(false)
  @Column({ type: DataType.ENUM(...Object.values(ConversationStatus)) })
  declare status: ConversationStatus;

  @AllowNull
  @Column({ field: "external_contact_id", type: DataType.STRING(191) })
  declare externalContactId: string | null;

  @AllowNull
  @Column({ field: "provider_session_id", type: DataType.STRING(191) })
  declare providerSessionId: string | null;

  @Default(DataType.NOW)
  @Column({ field: "started_at", type: DataType.DATE(3) })
  declare startedAt: Date;

  @Default(DataType.NOW)
  @Column({ field: "last_message_at", type: DataType.DATE(3) })
  declare lastMessageAt: Date;

  @BelongsTo(() => Company, {
    foreignKey: "companyId",
    as: "company",
    onDelete: "CASCADE",
  })
  declare company: Company;

  @BelongsTo(() => Lead, {
    foreignKey: "leadId",
    as: "lead",
    onDelete: "SET NULL",
  })
  declare lead: Lead | null;

  @HasMany(() => Message, { foreignKey: "conversationId", as: "messages" })
  declare messages: Message[];
}

@Table({ tableName: "messages", timestamps: false })
export class Message extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.CHAR(36) })
  declare id: string;

  @ForeignKey(() => Conversation)
  @AllowNull(false)
  @Column({ field: "conversation_id", type: DataType.CHAR(36) })
  declare conversationId: string;

  @AllowNull(false)
  @Column({
    field: "sender_type",
    type: DataType.ENUM(...Object.values(SenderType)),
  })
  declare senderType: SenderType;

  @Default(MessageType.TEXT)
  @AllowNull(false)
  @Column({
    field: "message_type",
    type: DataType.ENUM(...Object.values(MessageType)),
  })
  declare messageType: MessageType;

  @AllowNull(false)
  @Column({ type: DataType.TEXT })
  declare content: string;

  @AllowNull
  @Column({ field: "media_url", type: DataType.STRING(191) })
  declare mediaUrl: string | null;

  @AllowNull
  @Column({ field: "provider_message_id", type: DataType.STRING(191) })
  declare providerMessageId: string | null;

  @Default(DataType.NOW)
  @Column({ field: "created_at", type: DataType.DATE(3) })
  declare createdAt: Date;

  @BelongsTo(() => Conversation, {
    foreignKey: "conversationId",
    as: "conversation",
    onDelete: "CASCADE",
  })
  declare conversation: Conversation;
}

@Table({
  tableName: "message_metadata",
  timestamps: false,
  charset: "utf8mb4",
  collate: "utf8mb4_unicode_ci",
})
export class MessageMetadata extends Model {
  @PrimaryKey
  @ForeignKey(() => Message)
  @AllowNull(false)
  @Column({ field: "message_id", type: DataType.CHAR(36) })
  declare messageId: string;

  @AllowNull(false)
  @Column({ type: DataType.JSON })
  declare metadata: Record<string, unknown>;
}

@Table({
  tableName: "ai_settings",
  timestamps: true,
  createdAt: "createdAt",
  updatedAt: "updatedAt",
})
export class AiSettings extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.CHAR(36) })
  declare id: string;

  @Unique
  @ForeignKey(() => Company)
  @AllowNull(false)
  @Column({ field: "company_id", type: DataType.CHAR(36) })
  declare companyId: string;

  @Default("Ava")
  @AllowNull(false)
  @Column({ field: "assistant_name", type: DataType.STRING(191) })
  declare assistantName: string;

  @Default("Hello! How can I help you find a property?")
  @AllowNull(false)
  @Column({ type: DataType.TEXT })
  declare greeting: string;

  @AllowNull
  @Column({ field: "company_description", type: DataType.TEXT })
  declare companyDescription: string | null;

  @Default("professional")
  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare tone: string;

  @Default("English")
  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare language: string;

  @Default("VISUAL")
  @AllowNull(false)
  @Column({ field: "default_mode", type: DataType.STRING(191) })
  declare defaultMode: ConversationMode;

  @AllowNull
  @Column({ field: "avatar_config", type: DataType.JSON })
  declare avatarConfig: object | null;

  @AllowNull
  @Column({ field: "working_hours", type: DataType.JSON })
  declare workingHours: AiWorkingHours | null;

  @AllowNull
  @Column({ field: "escalation_settings", type: DataType.JSON })
  declare escalationSettings: AiEscalationSettings | null;

  @CreatedAt
  @Column({ field: "created_at", type: DataType.DATE(3) })
  declare createdAt: Date;

  @UpdatedAt
  @Column({ field: "updated_at", type: DataType.DATE(3) })
  declare updatedAt: Date;

  @BelongsTo(() => Company, {
    foreignKey: "companyId",
    as: "company",
    onDelete: "CASCADE",
  })
  declare company: Company;
}

@Table({
  tableName: "appointments",
  timestamps: true,
  createdAt: "createdAt",
  updatedAt: "updatedAt",
})
export class Appointment extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.CHAR(36) })
  declare id: string;

  @ForeignKey(() => Company)
  @AllowNull(false)
  @Column({ field: "company_id", type: DataType.CHAR(36) })
  declare companyId: string;

  @ForeignKey(() => Lead)
  @AllowNull(false)
  @Column({ field: "lead_id", type: DataType.CHAR(36) })
  declare leadId: string;

  @ForeignKey(() => Property)
  @AllowNull
  @Column({ field: "property_id", type: DataType.CHAR(36) })
  declare propertyId: string | null;

  @AllowNull(false)
  @Column({ field: "scheduled_start", type: DataType.DATE(3) })
  declare scheduledStart: Date;

  @AllowNull(false)
  @Column({ field: "scheduled_end", type: DataType.DATE(3) })
  declare scheduledEnd: Date;

  @Default(AppointmentStatus.PENDING)
  @AllowNull(false)
  @Column({ type: DataType.ENUM(...Object.values(AppointmentStatus)) })
  declare status: AppointmentStatus;

  @AllowNull
  @Column({ type: DataType.TEXT })
  declare notes: string | null;

  @CreatedAt
  @Column({ field: "created_at", type: DataType.DATE(3) })
  declare createdAt: Date;

  @UpdatedAt
  @Column({ field: "updated_at", type: DataType.DATE(3) })
  declare updatedAt: Date;

  @BelongsTo(() => Company, {
    foreignKey: "companyId",
    as: "company",
    onDelete: "CASCADE",
  })
  declare company: Company;

  @BelongsTo(() => Lead, {
    foreignKey: "leadId",
    as: "lead",
    onDelete: "CASCADE",
  })
  declare lead: Lead;

  @BelongsTo(() => Property, {
    foreignKey: "propertyId",
    as: "property",
    onDelete: "SET NULL",
  })
  declare property: Property | null;

  @HasOne(() => CustomerBooking, {
    foreignKey: "appointmentId",
    as: "customerBooking",
  })
  declare customerBooking: CustomerBooking | null;
}

@Table({
  tableName: "customers",
  charset: "utf8mb4",
  collate: "utf8mb4_unicode_ci",
  timestamps: true,
  createdAt: "createdAt",
  updatedAt: "updatedAt",
})
export class Customer extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.CHAR(36) })
  declare id: string;

  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare name: string;

  @Unique
  @AllowNull(false)
  @Column({ type: DataType.STRING(191) })
  declare email: string;

  @AllowNull
  @Column({ type: DataType.STRING(40) })
  declare phone: string | null;

  @AllowNull(false)
  @Column({ field: "password_hash", type: DataType.STRING(191) })
  declare passwordHash: string;

  @CreatedAt
  @Column({ field: "created_at", type: DataType.DATE(3) })
  declare createdAt: Date;

  @UpdatedAt
  @Column({ field: "updated_at", type: DataType.DATE(3) })
  declare updatedAt: Date;

  @HasMany(() => CustomerFavorite, { foreignKey: "customerId", as: "favorites" })
  declare favorites: CustomerFavorite[];

  @HasMany(() => CustomerBooking, { foreignKey: "customerId", as: "bookings" })
  declare bookings: CustomerBooking[];
}

@Table({
  tableName: "customer_favorites",
  charset: "utf8mb4",
  collate: "utf8mb4_unicode_ci",
  timestamps: false,
})
export class CustomerFavorite extends Model {
  @PrimaryKey
  @ForeignKey(() => Customer)
  @AllowNull(false)
  @Column({ field: "customer_id", type: DataType.CHAR(36) })
  declare customerId: string;

  @PrimaryKey
  @ForeignKey(() => Property)
  @AllowNull(false)
  @Column({ field: "property_id", type: DataType.CHAR(36) })
  declare propertyId: string;

  @Default(DataType.NOW)
  @Column({ field: "created_at", type: DataType.DATE(3) })
  declare createdAt: Date;

  @BelongsTo(() => Customer, { foreignKey: "customerId", as: "customer" })
  declare customer: Customer;

  @BelongsTo(() => Property, { foreignKey: "propertyId", as: "property" })
  declare property: Property;
}

@Table({
  tableName: "customer_bookings",
  charset: "utf8mb4",
  collate: "utf8mb4_unicode_ci",
  timestamps: true,
  createdAt: "createdAt",
  updatedAt: false,
})
export class CustomerBooking extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column({ type: DataType.CHAR(36) })
  declare id: string;

  @ForeignKey(() => Customer)
  @AllowNull(false)
  @Column({ field: "customer_id", type: DataType.CHAR(36) })
  declare customerId: string;

  @Unique
  @ForeignKey(() => Appointment)
  @AllowNull(false)
  @Column({ field: "appointment_id", type: DataType.CHAR(36) })
  declare appointmentId: string;

  @CreatedAt
  @Column({ field: "created_at", type: DataType.DATE(3) })
  declare createdAt: Date;

  @BelongsTo(() => Customer, { foreignKey: "customerId", as: "customer" })
  declare customer: Customer;

  @BelongsTo(() => Appointment, {
    foreignKey: "appointmentId",
    as: "appointment",
  })
  declare appointment: Appointment;
}

export const databaseModels = [
  User,
  Customer,
  Company,
  CompanyMember,
  CompanyInvitation,
  Property,
  Lead,
  Conversation,
  Message,
  MessageMetadata,
  AiSettings,
  Appointment,
  CustomerFavorite,
  CustomerBooking,
];
