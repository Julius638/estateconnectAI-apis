import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from "class-validator";
import { AuthService } from "../services/auth.service";
import { TeamService } from "../services/team.service";

class RegisterDto {
  @IsNotEmpty() name!: string;
  @IsEmail() email!: string;
  @MinLength(8) password!: string;
  @IsNotEmpty() companyName!: string;
}
class LoginDto {
  @IsEmail() email!: string;
  @IsNotEmpty() password!: string;
}
class AcceptInvitationDto {
  @IsString() @Matches(/^[a-f0-9]{64}$/i) token!: string;
  @IsString() @IsNotEmpty() @MaxLength(191) name!: string;
  @IsString() @MinLength(8) password!: string;
}

@Controller("auth")
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly teamService: TeamService,
  ) {}
  @Post("register") register(@Body() dto: RegisterDto) { return this.authService.register(dto); }
  @Post("login") login(@Body() dto: LoginDto) { return this.authService.login(dto); }
  /** Exposes safe invitation details for the public acceptance screen. */
  @Get("invitations/:token")
  getInvitation(@Param("token") token: string) {
    return this.teamService.getInvitation(token);
  }
  /** Accepts a valid invitation and returns an authenticated workspace session. */
  @Post("accept-invitation")
  acceptInvitation(@Body() dto: AcceptInvitationDto) {
    return this.authService.acceptInvitation(dto);
  }
}
