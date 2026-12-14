import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { createHash, randomBytes } from "crypto";
import {
  Company,
  CompanyInvitation,
  CompanyMember,
  MemberRole,
  MemberStatus,
  User,
} from "../database/models";
import type { AuthenticatedUser } from "../models/auth.model";
import { requireCompanyContext } from "../common/company-context";

type AssignableRole = MemberRole.ADMIN | MemberRole.AGENT;

@Injectable()
export class TeamService {
  /** Lists workspace membership and outstanding invitations after verifying access. */
  async list(user: AuthenticatedUser) {
    const { userId, companyId } = requireCompanyContext(user);
    await this.requireActiveMembership(userId, companyId);
    const [members, invitations] = await Promise.all([
      CompanyMember.findAll({
        where: { companyId },
        include: [{ model: User, as: "user", attributes: ["id", "name", "email"] }],
        order: [["joinedAt", "ASC"]],
      }),
      CompanyInvitation.findAll({
        where: { companyId, acceptedAt: null },
        order: [["createdAt", "DESC"]],
      }),
    ]);

    return {
      members: members.map((member) => ({
        id: member.id,
        userId: member.userId,
        name: member.user.name,
        email: member.user.email,
        role: member.role,
        status: member.status,
        joinedAt: member.joinedAt,
      })),
      invitations: invitations.map((invitation) => ({
        id: invitation.id,
        email: invitation.email,
        role: invitation.role,
        status: invitation.expiresAt > new Date() ? "PENDING" : "EXPIRED",
        createdAt: invitation.createdAt,
        expiresAt: invitation.expiresAt,
      })),
    };
  }

  /** Creates a one-time invitation link for an eligible workspace role. */
  async invite(
    user: AuthenticatedUser,
    input: { email: string; role: AssignableRole },
  ) {
    const { userId, companyId } = requireCompanyContext(user);
    const actor = await this.requireManager(userId, companyId);
    if (actor.role === MemberRole.ADMIN && input.role !== MemberRole.AGENT) {
      throw new ForbiddenException("Admins can invite agents only.");
    }

    const email = input.email.trim().toLowerCase();
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      const membership = await CompanyMember.findOne({
        where: { companyId, userId: existingUser.id },
      });
      if (membership && membership.status !== MemberStatus.SUSPENDED) {
        throw new ConflictException(
          "This person is already a member of the workspace.",
        );
      }
    }

    const existingInvitation = await CompanyInvitation.findOne({
      where: { companyId, email, acceptedAt: null },
    });
    if (existingInvitation && existingInvitation.expiresAt > new Date()) {
      throw new ConflictException(
        "An active invitation already exists for this email.",
      );
    }

    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const invitation = await CompanyInvitation.create({
      companyId,
      invitedByUserId: userId,
      email,
      role: input.role,
      tokenHash: this.hashToken(token),
      expiresAt,
    });
    const frontendOrigin =
      process.env.FRONTEND_ORIGIN?.split(",")[0]?.trim() ||
      "http://localhost:5173";

    return {
      id: invitation.id,
      email: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
      acceptUrl: `${frontendOrigin.replace(/\/$/, "")}/company/invitations/accept?token=${token}`,
    };
  }

  /** Changes a member role while preserving owner and administrator boundaries. */
  async updateMember(
    user: AuthenticatedUser,
    memberId: string,
    input: { role: AssignableRole },
  ) {
    const { userId, companyId } = requireCompanyContext(user);
    const actor = await this.requireManager(userId, companyId);
    const target = await CompanyMember.findOne({
      where: { id: memberId, companyId },
    });
    if (!target) throw new NotFoundException("Workspace member not found.");
    if (target.role === MemberRole.OWNER) {
      throw new ForbiddenException("The workspace owner's role cannot be changed.");
    }
    if (actor.role === MemberRole.ADMIN && target.role !== MemberRole.AGENT) {
      throw new ForbiddenException("Admins can manage agents only.");
    }
    if (actor.role !== MemberRole.OWNER && input.role !== MemberRole.AGENT) {
      throw new ForbiddenException("Only the owner can assign the admin role.");
    }
    await target.update({ role: input.role });
    return { id: target.id, role: target.role };
  }

  /** Suspends or reactivates a member without allowing an owner to be locked out. */
  async updateMemberStatus(
    user: AuthenticatedUser,
    memberId: string,
    status: MemberStatus.ACTIVE | MemberStatus.SUSPENDED,
  ) {
    const { userId, companyId } = requireCompanyContext(user);
    const actor = await this.requireManager(userId, companyId);
    const target = await CompanyMember.findOne({
      where: { id: memberId, companyId },
    });
    if (!target) throw new NotFoundException("Workspace member not found.");
    if (target.userId === userId || target.role === MemberRole.OWNER) {
      throw new ForbiddenException(
        "You cannot suspend yourself or a workspace owner.",
      );
    }
    if (actor.role === MemberRole.ADMIN && target.role !== MemberRole.AGENT) {
      throw new ForbiddenException("Admins can manage agents only.");
    }
    await target.update({ status });
    return { id: target.id, status: target.status };
  }

  /** Removes a pending or expired invitation from the workspace. */
  async revokeInvitation(user: AuthenticatedUser, invitationId: string) {
    const { userId, companyId } = requireCompanyContext(user);
    await this.requireManager(userId, companyId);
    const invitation = await CompanyInvitation.findOne({
      where: { id: invitationId, companyId, acceptedAt: null },
    });
    if (!invitation) throw new NotFoundException("Invitation not found.");
    await invitation.destroy();
    return { id: invitationId, revoked: true };
  }

  /** Returns safe invitation details for the person opening an invite link. */
  async getInvitation(token: string) {
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      throw new NotFoundException("This invitation is invalid or has expired.");
    }
    const invitation = await CompanyInvitation.findOne({
      where: { tokenHash: this.hashToken(token), acceptedAt: null },
    });
    if (!invitation || invitation.expiresAt <= new Date()) {
      throw new NotFoundException("This invitation is invalid or has expired.");
    }
    const company = await Company.findByPk(invitation.companyId);
    if (!company) throw new NotFoundException("Workspace no longer exists.");
    return {
      email: invitation.email,
      role: invitation.role,
      companyName: company.name,
      expiresAt: invitation.expiresAt,
    };
  }

  /** Confirms the caller's current membership before any team operation. */
  private async requireActiveMembership(userId: string, companyId: string) {
    const membership = await CompanyMember.findOne({
      where: { companyId, userId, status: MemberStatus.ACTIVE },
    });
    if (!membership) {
      throw new ForbiddenException("You do not have access to this workspace.");
    }
    return membership;
  }

  /** Restricts invitation and member administration to owners and admins. */
  private async requireManager(userId: string, companyId: string) {
    const membership = await this.requireActiveMembership(userId, companyId);
    if (
      membership.role !== MemberRole.OWNER &&
      membership.role !== MemberRole.ADMIN
    ) {
      throw new ForbiddenException(
        "Only workspace owners and admins can manage team members.",
      );
    }
    return membership;
  }

  /** Stores only a one-way digest of invitation bearer tokens. */
  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}
