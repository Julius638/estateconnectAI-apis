import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsString,
  MaxLength,
} from "class-validator";
import { CurrentUser } from "../common/current-user.decorator";
import { JwtAuthGuard } from "../common/jwt-auth.guard";
import { MemberRole, MemberStatus } from "../database/models";
import type { AuthenticatedUser } from "../models/auth.model";
import { TeamService } from "../services/team.service";

class CreateInvitationDto {
  @IsEmail()
  @MaxLength(191)
  email!: string;

  @IsIn([MemberRole.ADMIN, MemberRole.AGENT])
  role!: MemberRole.ADMIN | MemberRole.AGENT;
}

class UpdateMemberRoleDto {
  @IsIn([MemberRole.ADMIN, MemberRole.AGENT])
  role!: MemberRole.ADMIN | MemberRole.AGENT;
}

class UpdateMemberStatusDto {
  @IsIn([MemberStatus.ACTIVE, MemberStatus.SUSPENDED])
  status!: MemberStatus.ACTIVE | MemberStatus.SUSPENDED;
}

/** Provides authenticated, workspace-scoped team and invitation operations. */
@Controller("team")
@UseGuards(JwtAuthGuard)
export class TeamController {
  /** Injects team operations protected by active membership and role checks. */
  constructor(private readonly teamService: TeamService) {}

  /** Lists members and outstanding invitations for the signed-in workspace. */
  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.teamService.list(user);
  }

  /** Creates an invitation and returns its one-time acceptance URL. */
  @Post("invitations")
  invite(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateInvitationDto,
  ) {
    return this.teamService.invite(user, dto);
  }

  /** Revokes an invitation that has not yet been accepted. */
  @Delete("invitations/:id")
  revoke(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
  ) {
    return this.teamService.revokeInvitation(user, id);
  }

  /** Updates an eligible member's workspace role. */
  @Patch("members/:id/role")
  updateRole(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.teamService.updateMember(user, id, dto);
  }

  /** Suspends or reactivates an eligible workspace member. */
  @Patch("members/:id/status")
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateMemberStatusDto,
  ) {
    return this.teamService.updateMemberStatus(user, id, dto.status);
  }
}

