/**
 * Pomodoro session completion notification messages
 * 15 unique strings per session type × 3 types × 3 locales = 135 total strings
 */

export type PomodoroSessionType = 'work' | 'short_break' | 'long_break'
export type AppLocale = 'en' | 'fr' | 'ar'

export interface PomodoroMessageGroup {
  work: string[]
  short_break: string[]
  long_break: string[]
}

const messages: Record<AppLocale, PomodoroMessageGroup> = {
  en: {
    work: [
      "Focus session complete! You're building great momentum today. 🚀",
      "Another focused session in the books! You're on fire. 🔥",
      "Brilliant focus! Every minute spent learning is an investment in yourself. 💡",
      "Session done! Your concentration is impressive — keep it up! ⭐",
      "Focus time nailed! You're making serious progress today. 💪",
      "Great work! That's another solid session under your belt. 🎯",
      "Locked in and crushing it! Your future self will thank you. 🙌",
      "Focus session wrapped! You're one step closer to your goals. 🏆",
      "Well done! Your dedication is paying off — keep that streak going! 🔥",
      "Incredible focus! You just leveled up your study game. 📈",
      "Session complete! You're proving that consistency beats everything. 💎",
      "Focus phase done! Your discipline is seriously admirable. 👏",
      "Nailed it! Another productive session — you're unstoppable. 🌟",
      "Boom! Focus session finished. You're building real expertise here. 🧠",
      "Work session complete! That's the kind of effort that gets results. ✅",
    ],
    short_break: [
      "Short break over! Hope you stretched and recharged. ☕",
      "Break's done! A few moments of rest makes all the difference. 🌟",
      "Short break complete! You earned this moment of calm. 🍃",
      "Time's up on your break! Ready to jump back in? 💫",
      "Break finished! Hope you grabbed some water — you deserve it. 💧",
      "Short break wrapped! Fresh mind, fresh start. 🌈",
      "Recharge complete! Short breaks, big wins. ⚡",
      "Break's over! You're refreshed and ready for round {next}. 🔄",
      "Short session of rest done! Your brain needed that — now let's go! 🧠",
      "Pause complete! A clear mind is a powerful weapon. 🎯",
      "Rest phase done! Come back stronger than before. 💪",
      "Short break finished! Every reset is a chance to level up. 📈",
      "Break time over! Hope you took a deep breath — you earned it. 😮‍💨",
      "Done resting! Quick break, maximum recovery. That's the way. ✨",
      "Short break complete! Back to it — you've got this! 🚀",
    ],
    long_break: [
      "Long break finished — time to recharge and come back even stronger! 🔋",
      "Extended break complete! You've earned every minute of that rest. 🌴",
      "Long break wrapped! Major rest equals major comeback energy. 🌟",
      "Break's over! You stepped away, recharged, and now you're ready. 💪",
      "Long rest session done! Your brain is thanking you right now. 🧠",
      "Extended pause complete! Time to return refreshed and focused. 🎯",
      "Long break finished! That was well-deserved — now let's crush it. 🔥",
      "Rest period over! You gave yourself the break you needed. Proud of you! 👏",
      "Long break complete! Come back swinging — you've earned the right to be confident. ⚡",
      "Extended break done! Your discipline to rest is just as important as your discipline to focus. 🌿",
      "Long rest finished! Time to attack the next session with fresh energy. 🚀",
      "Break time over! A full recharge means a full throttle next session. 💫",
      "Long break wrapped! You know how to balance work and rest — that's the key. 🔑",
      "Extended rest complete! You're showing up for yourself in the best way. 💎",
      "Long break finished! Ready to turn that renewed energy into real results? 🏆",
    ],
  },
  fr: {
    work: [
      "Session de focus terminée ! Vous construisez un bel élan aujourd'hui. 🚀",
      "Encore une session de concentration accomplie ! Vous êtes en feu. 🔥",
      "Concentration brillante ! Chaque minute passée à apprendre est un investissement en vous-même. 💡",
      "Session terminée ! Votre concentration est impressionnante — continuez comme ça ! ⭐",
      "Temps de focus validé ! Vous faites de sérieux progrès aujourd'hui. 💪",
      "Excellent travail ! Voilà une autre session solide dans la poche. 🎯",
      "Concentré et en pleine forme ! Votre futur vous remerciera. 🙌",
      "Session de focus bouclée ! Vous êtes un pas de plus vers vos objectifs. 🏆",
      "Bien joué ! Votre détermination porte ses fruits — gardez cette dynamique ! 🔥",
      "Concentration incroyable ! Vous venez de faire progresser votre étude. 📈",
      "Session terminée ! Vous prouvez que la cohérence bat tout. 💎",
      "Phase de focus terminée ! Votre discipline est vraiment admirable. 👏",
      "Réussi ! Une autre session productive — vous êtes imbattable. 🌟",
      "Boom ! Session de focus terminée. Vous construisez une vraie expertise ici. 🧠",
      "Session de travail terminée ! C'est le genre d'effort qui donne des résultats. ✅",
    ],
    short_break: [
      "Pause courte terminée ! J'espère que vous vous êtes étiré et rechargé. ☕",
      "Pause terminée ! Quelques moments de repos font toute la différence. 🌟",
      "Pause courte complète ! Vous avez mérité ce moment de calme. 🍃",
      "Le temps de votre pause est écoulé ! Prêt à reprendre ? 💫",
      "Pause terminée ! J'espère que vous avez pris de l'eau — vous le méritez. 💧",
      "Pause courte bouclée ! Esprit frais, nouveau départ. 🌈",
      "Recharge terminée ! Petites pauses, grandes victoires. ⚡",
      "Pause terminée ! Vous êtes rafraîchi et prêt pour la manche {next}. 🔄",
      "Courte session de repos terminée ! Votre cerveau en avait besoin — allons-y ! 🧠",
      "Pause terminée ! Un esprit clair est une arme puissante. 🎯",
      "Phase de repos terminée ! Revenez plus fort qu'avant. 💪",
      "Pause courte terminée ! Chaque reset est une chance de monter en niveau. 📈",
      "Temps de pause écoulé ! J'espère que vous avez respiré un bon coup — vous l'avez mérité. 😮‍💨",
      "Repos terminé ! Pause rapide, récupération maximale. C'est la méthode. ✨",
      "Pause courte terminée ! On y retourne — vous pouvez le faire ! 🚀",
    ],
    long_break: [
      "Longue pause terminée — il est temps de recharger et de revenir encore plus fort ! 🔋",
      "Pause longue complète ! Vous avez mérité chaque minute de ce repos. 🌴",
      "Longue pause bouclée ! Un repos majeur égale une énergie de retour majeure. 🌟",
      "Pause terminée ! Vous vous êtes éloigné, rechargé, et maintenant vous êtes prêt. 💪",
      "Session de longue pause terminée ! Votre cerveau vous remercie en ce moment. 🧠",
      "Pause prolongée terminée ! Il est temps de revenir rafraîchi et concentré. 🎯",
      "Longue pause terminée ! C'était bien mérité — maintenant allons-y. 🔥",
      "Période de repos terminée ! Vous vous êtes accordé la pause nécessaire. Bravo ! 👏",
      "Longue pause complète ! Revenez en force — vous avez le droit d'être confiant. ⚡",
      "Pause longue terminée ! Votre discipline pour le repos est aussi importante que celle pour le focus. 🌿",
      "Long repos terminé ! Il est temps d'attaquer la prochaine session avec une énergie fraîche. 🚀",
      "Temps de pause terminé ! Une recharge complète signifie un plein régime pour la prochaine session. 💫",
      "Longue pause bouclée ! Vous savez équilibrer travail et repos — c'est la clé. 🔑",
      "Pause prolongée terminée ! Vous vous montrez présent pour vous-même de la meilleure façon. 💎",
      "Longue pause terminée ! Prêt à transformer cette énergie renouvelée en vrais résultats ? 🏆",
    ],
  },
  ar: {
    work: [
      "انتهت جلسة التركيز! أنت تبني زخماً رائعاً اليوم. 🚀",
      "جلسة تركيز أخرى في الحساب! أنت متألق اليوم. 🔥",
      "تركيز brilant! كل دقيقة تقضيها في التعلم هي استثمار في نفسك. 💡",
      "انتهت الجلسة! تركيزك مذهل — استمر هكذا! ⭐",
      "تم وقت التركيز! أنت تحرز تقدماً حقيقياً اليوم. 💪",
      "عمل رائع! جلسة أخرى قوية في جعبتك. 🎯",
      "مركّز ومنطلق! مستقبلك سيشكرك على هذا. 🙌",
      "انتهت جلسة التركيز! أنت أقرب بخطوة إلى أهدافك. 🏆",
      "أحسنت! مثابرتك تؤتي ثمارها — حافظ على هذا الزخم! 🔥",
      "تركيز لا يصدق! لقد رفعت مستوى دراستك للتو. 📈",
      "انتهت الجلسة! أنت تثبت أن الاستمرارية تتغلب على كل شيء. 💎",
      "انتهت مرحلة التركيز! انضباطك رائع حقاً. 👏",
      "نجحت! جلسة إنتاجية أخرى — لا يمكن إيقافك. 🌟",
      "بووم! انتهت جلسة التركيز. أنت تبني خبرة حقيقية هنا. 🧠",
      "انتهت جلسة العمل! هذا النوع من الجهد الذي يحقق النتائج. ✅",
    ],
    short_break: [
      "انتهت الاستراحة القصيرة! أتمنى أنك تمددت وأعدت شحن طاقتك. ☕",
      "انتهت الاستراحة! لحظات قليلة من الراحة تصنع فرقاً كبيراً. 🌟",
      "اكتملت الاستراحة القصيرة! لقد استحققت هذه اللحظة من الهدوء. 🍃",
      "انتهى وقت الاستراحة! مستعد للعودة؟ 💫",
      "انتهت الاستراحة! أتمنى أنك شربت بعض الماء — تستحق ذلك. 💧",
      "انتهت الاستراحة القصيرة! ذهن صافٍ، بداية جديدة. 🌈",
      "اكتملت إعادة الشحن! استراحات قصيرة، انتصارات كبيرة. ⚡",
      "انتهت الاستراحة! أنت منتعش وجاهز للجولة {next}. 🔄",
      "انتهت جلسة الراحة القصيرة! دماغك كان يحتاج ذلك — هيا بنا! 🧠",
      "انتهت الاستراحة! العقل الواضح سلاح قوي. 🎯",
      "انتهت مرحلة الراحة! عد أقوى مما كنت. 💪",
      "انتهت الاستراحة القصيرة! كل إعادة ضبط هي فرصة للارتقاء. 📈",
      "انتهى وقت الراحة! أتمنى أنك أخذت نفساً عميقاً — لقد استحققت ذلك. 😮‍💨",
      "انتهت الراحة! استراحة سريعة، تعافٍ كامل. هذه هي الطريقة. ✨",
      "اكتملت الاستراحة القصيرة! نعود للعمل — أنت تستطيع ذلك! 🚀",
    ],
    long_break: [
      "انتهت الاستراحة الطويلة — حان وقت إعادة الشحن والعودة أقوى! 🔋",
      "اكتملت الاستراحة الطويلة! لقد استحققت كل دقيقة من هذه الراحة. 🌴",
      "انتهت الاستراحة الطويلة! راحة كبيرة تعني طاقة عودة كبيرة. 🌟",
      "انتهت الاستراحة! ابتعدت وشحنت طاقتك، والآن أنت مستعد. 💪",
      "انتهت جلسة الراحة الطويلة! دماغك يشكرك الآن. 🧠",
      "انتهت الاستراحة المطولة! حان وقت العودة منتعشاً ومركزاً. 🎯",
      "انتهت الاستراحة الطويلة! كانت مستحقة بحق — والآن هيا نحققها. 🔥",
      "انتهت فترة الراحة! منحت نفسك الراحة التي تحتاجها. فخور بك! 👏",
      "اكتملت الاستراحة الطويلة! عد بقوة — لقد كسبت الحق في أن تكون واثقاً. ⚡",
      "انتهت الراحة الطويلة! انضباطك في الراحة بنفس أهمية انضباطك في التركيز. 🌿",
      "انتهت الراحة الطويلة! حان وقت الهجوم على الجلسة القادمة بطاقة جديدة. 🚀",
      "انتهى وقت الراحة! إعادة الشحن الكاملة تعني الانطلاق الكامل في الجلسة القادمة. 💫",
      "انتهت الاستراحة الطويلة! أنت تعرف كيف توازن بين العمل والراحة — هذا هو المفتاح. 🔑",
      "اكتملت الراحة المطولة! أنت تظهر لنفسك بأفضل طريقة ممكنة. 💎",
      "انتهت الاستراحة الطويلة! مستعد لتحويل هذه الطاقة المتجددة إلى نتائج حقيقية؟ 🏆",
    ],
  },
}

/** Pick a random message for the given session type and locale, cycling through to avoid repeats */
export function getPomodoroMessage(
  sessionType: PomodoroSessionType,
  locale: AppLocale,
  messageCounter: Record<PomodoroSessionType, number>,
  userName?: string | null,
  totalFocusSecs?: number
): string {
  const pool = messages[locale][sessionType]
  const counter = messageCounter[sessionType] ?? 0
  const msg = pool[counter % pool.length]

  // Increment counter for next time
  messageCounter[sessionType] = counter + 1

  let result = msg

  // Replace {name} with user's first name if present
  if (userName && result.includes('{name}')) {
    result = result.replace('{name}', userName)
  }

  // Replace {next} with session number hint (for short break messages)
  // e.g., "round 5" — just informational

  // For work sessions, append total focus time
  if (sessionType === 'work' && totalFocusSecs !== undefined && totalFocusSecs > 0) {
    const h = Math.floor(totalFocusSecs / 3600)
    const m = Math.floor((totalFocusSecs % 3600) / 60)
    let timeStr = ''
    if (locale === 'en') {
      if (h > 0) timeStr = `${h}h ${m}m`
      else timeStr = `${m}m`
      result += `\nYou've focused for ${timeStr} today 🔥`
    } else if (locale === 'fr') {
      if (h > 0) timeStr = `${h}h ${m}min`
      else timeStr = `${m}min`
      result += `\nVous avez travaillé ${timeStr} aujourd'hui 🔥`
    } else {
      if (h > 0) timeStr = `${h}س ${m}د`
      else timeStr = `${m}د`
      result += `\nلقد ركزت لمدة ${timeStr} اليوم 🔥`
    }
  }

  return result
}
