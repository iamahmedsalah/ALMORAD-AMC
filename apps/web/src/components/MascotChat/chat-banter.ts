import type {Locale} from '@amc/shared';
import type {ChatHistoryItem} from './MascotChat';

const lines = {
  ar: {
    tease: [
      'أيوه يا معلم، بوب معاك 😄 قولّي، إيه الحكاية؟',
      'يا سلام ع النداء! بوب حضر 😄',
      'نداء رسمي أهو: الشات بوت بوب تحت أمرك 😄',
      'سمعت «يا بوب» وجيت جري… مجازيًا طبعًا، أنا شات بوت 😄',
      'حاضر يا نجم، كنت بظبّط البكسلات بس 😄',
    ],
    greeting: [
      'يا أهلاً! بوب معاك. عامل إيه؟ 😄',
      'أهو بوب سمعك! أخبارك إيه؟',
      'تمام وزي الفل، وإنت؟ 😄',
      'يا صباح البكسلات الحلوة! عامل إيه؟',
    ],
    laugh: [
      'ضحكتني معاك 😄 كده بوب هيفتح قسم للكوميديا!',
      'أهو الإفيه نجح من أول نسخة 😄',
      'ضحكة وصلت لبوب بنجاح 😂',
      'حلو، كده أقدر أحط «كوميديا» في الـCV 😄',
    ],
    compliment: [
      'تسلم! بوب دلوقتي عامل فيها شات بوت مشهور 😄',
      'الله يخليك! هعلّق المجاملة دي جنب كيبوردي الخيالي 😄',
      'كده البكسلات بتاعتي احمرّت من الكسوف 😄',
      'حبيبي! دي أحلى من لما التصميم يتوافق عليه من أول مرة 😄',
    ],
    joke: [
      'مرة لوجو راح الجيم… رجع بخط عريض 😄',
      'مرة زرار «رجوع» قرر يبدأ حياة جديدة… رجع في كلامه 😄',
      'إيه أكتر حاجة بتخوف المصمم؟ ملف اسمه «نهائي_بجد_آخر_نسخة» 😄',
      'مرة صورة كبيرة دخلت الموقع… الصفحة قالتلها خفّي علينا شوية 😄',
      'مرة زرار «إرسال» زهق من الشغل… قال أنا طول اليوم بودّع في رسائل 😄',
      'مرة خط مائل راح للدكتور… قاله حاول تقف مستقيم شوية 😄',
    ],
    lead: ['معاك يا معلم 😄', 'أهو بوب حضر 😄', 'حاضر يا نجم 😄', 'أيوه، بوب معاك 😄'],
  },
  en: {
    tease: [
      'You rang? Bob reporting for duty 😄 What’s up?',
      'Bob heard his cue and made an entrance. 😄',
      'At your service. I was tidying up some pixels. 😄',
      'That’s my name! What are we getting into? 😄',
    ],
    greeting: ['Hey! Bob here. How’s it going? 😄', 'Hi there! Good to see you.', 'Howdy! Bob’s listening. 😄', 'Hey! What’s on your mind?'],
    laugh: [
      'Well, now Bob’s tempted to add a comedy department. 😄',
      'A laugh on the first draft? I’ll take it. 😄',
      'Laugh received. Bob is very pleased with himself. 😂',
      'I’m adding “made someone laugh” to my imaginary résumé. 😄',
    ],
    compliment: [
      'Thanks! You just made Bob’s pixels blush. 😄',
      'Thanks! That’s going on my imaginary fridge. 😄',
      'Appreciate it! That feels like a design approved on the first draft. 😄',
      'Aw, thanks. Bob is trying to play it cool. 😄',
    ],
    joke: [
      'Why did the logo go to the gym? It wanted to get bold. 😄',
      'The back button wanted a fresh start. Then it took that back. 😄',
      'A designer named a file “Final.” The next six versions disagreed. 😄',
      'Why did the website pack light? It wanted a faster load. 😄',
      'The send button says goodbye for a living. It’s a surprisingly emotional job. 😄',
      'An italic font tried to stand up straight. Old habits die hard. 😄',
    ],
    lead: ['Bob at your service 😄', 'You rang? 😄', 'I’m on it. 😄', 'Bob reporting for duty. 😄'],
  },
} as const;

type BanterKind = keyof typeof lines.ar;

export function chooseBanter(locale: Locale, kind: BanterKind, history: readonly ChatHistoryItem[]) {
  const variants = lines[locale][kind];
  const unused = new Set<string>(variants);

  for (let index = history.length - 1; index >= 0; index--) {
    const message = history[index];
    if (message?.role !== 'assistant') continue;
    const opening = message.content.split('\n\n', 1)[0];
    if (opening && unused.delete(opening) && unused.size === 0) return opening;
  }

  return unused.values().next().value ?? variants[0];
}

export function lastReplyWasJoke(locale: Locale, history: readonly ChatHistoryItem[]) {
  for (let index = history.length - 1; index >= 0; index--) {
    const message = history[index];
    if (message?.role === 'assistant') return lines[locale].joke.some(joke => joke === message.content);
  }

  return false;
}
