import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Op } from "sequelize";
import {
  Conversation,
  ConversationChannel,
  ConversationStatus,
  Lead,
  Message,
  MessageType,
  SenderType,
} from "../database/models";
import type { AuthenticatedUser } from "../models/auth.model";

@Injectable()
export class ConversationsService {
  /** Requires an authenticated workspace context for every inbox operation. */
  private companyId(user?: AuthenticatedUser): string {
    if (!user?.sub || !user.companyId) {
      throw new ForbiddenException("Company context is required");
    }
    return user.companyId;
  }

  /** Finds one conversation only when it belongs to the active workspace. */
  private async findConversation(
    user: AuthenticatedUser,
    conversationId: string,
  ) {
    const conversation = await Conversation.findOne({
      where: { id: conversationId, companyId: this.companyId(user) },
    });
    if (!conversation) throw new NotFoundException("Conversation not found");
    return conversation;
  }

  /** Returns recent workspace conversations with contact and latest-message summaries. */
  list(
    user: AuthenticatedUser,
    filters: {
      q?: string;
      status?: ConversationStatus;
      channel?: ConversationChannel;
    } = {},
  ) {
    const companyId = this.companyId(user);
    const query = filters.q?.trim();
    return Conversation.findAll({
      where: {
        companyId,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.channel ? { channel: filters.channel } : {}),
        ...(query
          ? {
              [Op.or]: [
                { externalContactId: { [Op.like]: `%${query}%` } },
                { "$lead.fullName$": { [Op.like]: `%${query}%` } },
                { "$lead.phone$": { [Op.like]: `%${query}%` } },
                { "$lead.email$": { [Op.like]: `%${query}%` } },
              ],
            }
          : {}),
      },
      include: [
        {
          model: Lead,
          as: "lead",
          attributes: ["id", "fullName", "phone", "email"],
          required: false,
        },
        {
          model: Message,
          as: "messages",
          attributes: ["id", "senderType", "content", "createdAt"],
          separate: true,
          limit: 1,
          order: [["createdAt", "DESC"]],
        },
      ],
      order: [["lastMessageAt", "DESC"]],
      limit: 100,
    });
  }

  /** Loads a conversation's full message history after confirming workspace ownership. */
  async messages(user: AuthenticatedUser, conversationId: string) {
    const conversation = await this.findConversation(user, conversationId);
    return Message.findAll({
      where: { conversationId: conversation.id },
      order: [["createdAt", "ASC"]],
      limit: 500,
    });
  }

  /** Saves a website reply from the signed-in agent and reopens handled conversations. */
  async sendMessage(
    user: AuthenticatedUser,
    conversationId: string,
    content: string,
  ) {
    const conversation = await this.findConversation(user, conversationId);
    const reply = content.trim();
    if (!reply) throw new BadRequestException("Message content is required");
    if (conversation.status === ConversationStatus.CLOSED) {
      throw new BadRequestException("Reopen the conversation before replying");
    }
    if (conversation.channel === ConversationChannel.WHATSAPP) {
      throw new BadRequestException(
        "WhatsApp outbound messaging is not configured for this workspace",
      );
    }

    const message = await Message.create({
      conversationId: conversation.id,
      senderType: SenderType.AGENT,
      messageType: MessageType.TEXT,
      content: reply,
    });
    conversation.status = ConversationStatus.OPEN;
    conversation.lastMessageAt = message.createdAt;
    await conversation.save();
    return message;
  }

  /** Updates a conversation status only when it belongs to the active workspace. */
  async updateStatus(
    user: AuthenticatedUser,
    conversationId: string,
    status: ConversationStatus,
  ) {
    const conversation = await this.findConversation(user, conversationId);
    await conversation.update({ status });
    return conversation;
  }
}
