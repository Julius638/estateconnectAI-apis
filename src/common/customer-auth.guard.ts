import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { Request } from "express";
import type { AuthenticatedUser } from "../models/auth.model";

@Injectable()
export class CustomerAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  /** Accepts only customer-issued tokens on customer account endpoints. */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedUser }>();
    const [scheme, token] = request.headers.authorization?.split(" ") ?? [];
    if (scheme !== "Bearer" || !token) {
      throw new UnauthorizedException("Customer sign-in required");
    }

    try {
      const user = await this.jwtService.verifyAsync<AuthenticatedUser>(token);
      if (user.accountType !== "CUSTOMER" || !user.sub) {
        throw new UnauthorizedException("Customer sign-in required");
      }
      request.user = user;
      return true;
    } catch {
      throw new UnauthorizedException("Invalid or expired customer token");
    }
  }
}
