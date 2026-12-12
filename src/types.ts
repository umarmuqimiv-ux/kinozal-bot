import type { Context, SessionFlavor } from 'grammy';
import type { Conversation, ConversationFlavor } from '@grammyjs/conversations';
import type { AppConfig } from './config';

export interface SessionData {
  awaitingSearchQuery?: boolean;
  lastSearchQuery?: string;
  pendingDeepLinkCode?: number;
}

export interface BotCustomFlavor {
  config: AppConfig;
}

export type BaseContext = Context & SessionFlavor<SessionData> & BotCustomFlavor;
export type BotContext = ConversationFlavor<BaseContext>;
export type BotConversation = Conversation<BotContext, BaseContext>;
