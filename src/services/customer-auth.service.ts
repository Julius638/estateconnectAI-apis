import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { UniqueConstraintError } from "sequelize";
import * as bcrypt from "bcryptjs";
import { Customer } from "../database/models";

interface CustomerRegistration {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

interface CustomerCredentials {
  email: string;
  password: string;
}

@Injectable()
export class CustomerAuthService {
  constructor(private readonly jwt: JwtService) {}

  /** Creates an independent public-customer account and starts its session. */
  async register(input: CustomerRegistration) {
    const email = input.email.toLowerCase().trim();
    if (Buffer.byteLength(input.password, "utf8") > 72) {
      throw new BadRequestException("Password must be 72 bytes or fewer.");
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    let customer: Customer;
    try {
      customer = await Customer.create({
        name: input.name.trim(),
        email,
        phone: input.phone?.trim() || null,
        passwordHash,
      });
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw new ConflictException("An account with this email already exists.");
      }
      throw error;
    }
    return this.session(customer);
  }

  /** Verifies customer credentials without accepting company workspace accounts. */
  async login(input: CustomerCredentials) {
    const customer = await Customer.findOne({
      where: { email: input.email.toLowerCase().trim() },
    });
    if (!customer || !(await bcrypt.compare(input.password, customer.passwordHash))) {
      throw new UnauthorizedException("Invalid email or password.");
    }
    return this.session(customer);
  }

  private async session(customer: Customer) {
    const accessToken = await this.jwt.signAsync({
      sub: customer.id,
      email: customer.email,
      accountType: "CUSTOMER",
    });
    return {
      accessToken,
      user: {
        id: customer.id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
      },
    };
  }
}
