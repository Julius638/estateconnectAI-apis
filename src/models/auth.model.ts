export interface AuthenticatedUser {
  sub: string;
  email: string;
  companyId?: string;
  role?: "OWNER" | "ADMIN" | "AGENT";
  accountType?: "CUSTOMER";
}
