import { Body, Controller, Post } from "@nestjs/common";
import { Transform } from "class-transformer";
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import { CustomerAuthService } from "../services/customer-auth.service";

class RegisterCustomerDto {
  @IsString() @IsNotEmpty() @MaxLength(191) name!: string;
  @IsEmail() @MaxLength(191) email!: string;
  @IsString() @MinLength(8) @MaxLength(72) password!: string;
  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? value.replace(/[\s-]/g, "") : value))
  @IsString()
  @Matches(/^(?:\+?234|0)[789][01]\d{8}$/)
  phone?: string;
}

class LoginCustomerDto {
  @IsEmail() email!: string;
  @IsString() @IsNotEmpty() password!: string;
}

@Controller("customer-auth")
export class CustomerAuthController {
  constructor(private readonly customerAuth: CustomerAuthService) {}

  @Post("signup")
  signUp(@Body() dto: RegisterCustomerDto) {
    return this.customerAuth.register(dto);
  }

  @Post("login")
  login(@Body() dto: LoginCustomerDto) {
    return this.customerAuth.login(dto);
  }
}
