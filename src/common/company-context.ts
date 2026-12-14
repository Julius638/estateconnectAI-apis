import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import type { AuthenticatedUser } from "../models/auth.model";

export function requireCompanyContext(user?: AuthenticatedUser): { userId: string; companyId: string } {
  if (!user?.sub) throw new UnauthorizedException();
  if (!user.companyId) throw new ForbiddenException("Select an active company workspace");
  return { userId: user.sub, companyId: user.companyId };
}
