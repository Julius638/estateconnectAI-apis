import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
import { createHash } from "crypto";
import { JwtService } from "@nestjs/jwt";
import { InjectConnection } from "@nestjs/sequelize";
import { Sequelize } from "sequelize-typescript";
import * as bcrypt from "bcryptjs";
import {
  AiSettings,
  Company,
  CompanyInvitation,
  CompanyMember,
  CompanyStatus,
  MemberRole,
  MemberStatus,
  User,
  UserStatus,
} from "../database/models";

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  companyName: string;
}
interface LoginInput {
  email: string;
  password: string;
}
interface AcceptInvitationInput {
  token: string;
  name: string;
  password: string;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectConnection() private readonly sequelize: Sequelize,
    private readonly jwt: JwtService,
  ) {}

  /** Registers a workspace owner and creates their initial company data atomically. */
  async register(input: RegisterInput) {
    const email = input.email.toLowerCase().trim();
    const existing = await User.findOne({ where: { email } });
    if (existing)
      throw new ConflictException("An account with this email already exists");
    const passwordHash = await bcrypt.hash(input.password, 12);
    const slugBase =
      input.companyName
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "company";
    const slug = `${slugBase}-${Date.now().toString(36)}`;
    const result = await this.sequelize.transaction(async (transaction) => {
      const user = await User.create(
        { name: input.name, email, passwordHash, status: UserStatus.ACTIVE },
        { transaction },
      );
      const company = await Company.create(
        { name: input.companyName, slug, status: CompanyStatus.ACTIVE },
        { transaction },
      );
      await CompanyMember.create(
        {
          userId: user.id,
          companyId: company.id,
          role: MemberRole.OWNER,
          status: MemberStatus.ACTIVE,
        },
        { transaction },
      );
      await AiSettings.create({ companyId: company.id }, { transaction });
      return { user, company };
    });
    const accessToken = await this.jwt.signAsync({
      sub: result.user.id,
      email: result.user.email,
      companyId: result.company.id,
      role: "OWNER",
    });
    return {
      accessToken,
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        role: "OWNER",
      },
      company: {
        id: result.company.id,
        name: result.company.name,
        slug: result.company.slug,
      },
    };
  }

  /** Authenticates credentials and returns workspace details needed by the company dashboard. */
  async login(input: LoginInput) {
    const user = await User.findOne({
      where: { email: input.email.toLowerCase().trim() },
      include: [
        {
          model: CompanyMember,
          as: "memberships",
          where: { status: MemberStatus.ACTIVE },
          required: false,
          include: [{ model: Company, as: "company" }],
        },
      ],
    });
    if (!user || !(await bcrypt.compare(input.password, user.passwordHash)))
      throw new UnauthorizedException("Invalid email or password");
    const membership = user.memberships?.[0];
    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      ...(membership
        ? { companyId: membership.companyId, role: membership.role }
        : {}),
    });
    return {
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: membership?.role ?? null,
      },
      company: membership
        ? { id: membership.company.id, name: membership.company.name }
        : null,
    };
  }

  /** Accepts a one-time company invitation and creates or joins its named user account. */
  async acceptInvitation(input: AcceptInvitationInput) {
    const tokenHash = createHash("sha256").update(input.token).digest("hex");
    const result = await this.sequelize.transaction(async (transaction) => {
      const invitation = await CompanyInvitation.findOne({
        where: { tokenHash, acceptedAt: null },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!invitation || invitation.expiresAt <= new Date()) {
        throw new NotFoundException(
          "This invitation is invalid or has expired.",
        );
      }

      const company = await Company.findOne({
        where: { id: invitation.companyId, status: CompanyStatus.ACTIVE },
        transaction,
      });
      if (!company) throw new NotFoundException("Workspace no longer exists.");

      let user = await User.findOne({
        where: { email: invitation.email },
        transaction,
      });
      if (user) {
        if (
          user.status !== UserStatus.ACTIVE ||
          !(await bcrypt.compare(input.password, user.passwordHash))
        ) {
          throw new UnauthorizedException(
            "The password does not match the existing account for this email.",
          );
        }
      } else {
        user = await User.create(
          {
            name: input.name.trim(),
            email: invitation.email,
            passwordHash: await bcrypt.hash(input.password, 12),
            status: UserStatus.ACTIVE,
          },
          { transaction },
        );
      }

      const existingMembership = await CompanyMember.findOne({
        where: { companyId: company.id, userId: user.id },
        transaction,
      });
      if (existingMembership?.status === MemberStatus.ACTIVE) {
        throw new ConflictException(
          "This account already belongs to the workspace.",
        );
      }
      if (existingMembership) {
        await existingMembership.update(
          {
            role: invitation.role,
            status: MemberStatus.ACTIVE,
            joinedAt: new Date(),
          },
          { transaction },
        );
      } else {
        await CompanyMember.create(
          {
            companyId: company.id,
            userId: user.id,
            role: invitation.role,
            status: MemberStatus.ACTIVE,
          },
          { transaction },
        );
      }
      await invitation.update({ acceptedAt: new Date() }, { transaction });
      return { user, company, role: invitation.role };
    });

    const accessToken = await this.jwt.signAsync({
      sub: result.user.id,
      email: result.user.email,
      companyId: result.company.id,
      role: result.role,
    });
    return {
      accessToken,
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        role: result.role,
      },
      company: { id: result.company.id, name: result.company.name },
    };
  }
}
