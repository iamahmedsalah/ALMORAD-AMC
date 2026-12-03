import type {NextRequest} from 'next/server';
import {forward} from '@/lib/server/api-proxy';

export const runtime = 'nodejs';

export function POST(request: NextRequest) {
  return forward(request, 'reply', 'chatbot');
}
