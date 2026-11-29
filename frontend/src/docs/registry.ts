import type { ComponentType } from 'react';
import Overview from './pages/Overview';
import QuickStart from './pages/QuickStart';
import Network from './pages/Network';
import Lifecycle from './pages/Lifecycle';
import MoneyFlow from './pages/MoneyFlow';
import Evidence from './pages/Evidence';
import Review from './pages/Review';
import Reference from './pages/Reference';
import Errors from './pages/Errors';
import Security from './pages/Security';
import Faq from './pages/Faq';

export interface DocMeta {
  slug: string;
  title: string;
  group: 'Start here' | 'Concepts' | 'Reference';
  summary: string;
  Component: ComponentType;
}

export const DOC_PAGES: DocMeta[] = [
  { slug: 'overview', title: 'Overview', group: 'Start here', summary: 'What Handback is, who it is for, and why validators only judge disputed items.', Component: Overview },
  { slug: 'quickstart', title: 'Quickstart', group: 'Start here', summary: 'Open, accept, return, claim and settle your first loan on Studionet, step by step.', Component: QuickStart },
  { slug: 'network', title: 'Wallet & network', group: 'Start here', summary: 'EIP-6963 wallets, adding GenLayer Studionet, connecting, disconnecting and switching networks.', Component: Network },
  { slug: 'lifecycle', title: 'Lifecycle & deadlines', group: 'Concepts', summary: 'The state machine, every time window and who may act when.', Component: Lifecycle },
  { slug: 'money', title: 'Money flow & ledger', group: 'Concepts', summary: 'Credit, stakes, deposits, per-item caps and every payout outcome.', Component: MoneyFlow },
  { slug: 'evidence', title: 'Evidence & hashing', group: 'Concepts', summary: 'How inventories and reports are written, hashed, hosted and verified.', Component: Evidence },
  { slug: 'review', title: 'Validator review', group: 'Concepts', summary: 'What validators see, how they agree, every ruling and who gets blamed for what.', Component: Review },
  { slug: 'reference', title: 'Contract reference', group: 'Reference', summary: 'All 20 public methods with callers, parameters, guards and effects.', Component: Reference },
  { slug: 'errors', title: 'Errors & troubleshooting', group: 'Reference', summary: 'Every contract error message, what causes it and how to fix it.', Component: Errors },
  { slug: 'security', title: 'Security & limits', group: 'Reference', summary: 'Trust boundaries, what the contract does not prove and known limitations.', Component: Security },
  { slug: 'faq', title: 'FAQ & glossary', group: 'Reference', summary: 'Short answers to common questions and a glossary of every term.', Component: Faq },
];
