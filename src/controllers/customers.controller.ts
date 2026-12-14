import {
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Body,
  UseGuards,
} from "@nestjs/common";
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from "class-validator";
import { CurrentCustomer } from "../common/current-customer.decorator";
import { CustomerAuthGuard } from "../common/customer-auth.guard";
import type { AuthenticatedUser } from "../models/auth.model";
import { CustomersService } from "../services/customers.service";

class CreateCustomerBookingDto {
  @IsString() @IsNotEmpty() @Matches(/^\d{4}-\d{2}-\d{2}$/) date!: string;
  @IsString() @IsNotEmpty() @Matches(/^\d{2}:\d{2}$/) time!: string;
  @IsString() @IsNotEmpty() @MaxLength(40) phone!: string;
  @IsOptional() @IsString() @MaxLength(5000) message?: string;
  @IsUUID() propertyId!: string;
}

@Controller("customers/me")
@UseGuards(CustomerAuthGuard)
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  profile(@CurrentCustomer() user: AuthenticatedUser) {
    return this.customers.profile(user.sub);
  }

  @Get("favorites")
  favorites(@CurrentCustomer() user: AuthenticatedUser) {
    return this.customers.favorites(user.sub);
  }

  @Post("favorites/:propertyId")
  addFavorite(
    @CurrentCustomer() user: AuthenticatedUser,
    @Param("propertyId", ParseUUIDPipe) propertyId: string,
  ) {
    return this.customers.addFavorite(user.sub, propertyId);
  }

  @Delete("favorites/:propertyId")
  removeFavorite(
    @CurrentCustomer() user: AuthenticatedUser,
    @Param("propertyId", ParseUUIDPipe) propertyId: string,
  ) {
    return this.customers.removeFavorite(user.sub, propertyId);
  }

  @Get("bookings")
  bookings(@CurrentCustomer() user: AuthenticatedUser) {
    return this.customers.bookings(user.sub);
  }

  @Post("bookings")
  book(
    @CurrentCustomer() user: AuthenticatedUser,
    @Body() dto: CreateCustomerBookingDto,
  ) {
    return this.customers.book(user.sub, dto);
  }
}
