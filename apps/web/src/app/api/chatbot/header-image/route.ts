import type {NextRequest} from 'next/server';
import {forward} from '@/lib/server/api-proxy';

export const runtime = 'nodejs';

export function GET(request: NextRequest) {
  return forward(request, 'header-image', 'chatbot');
}
