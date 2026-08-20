/**
 * /api/chat — Streaming AI chat endpoint
 *
 * Key changes from original:
 * - Uses OpenAI SDK (already in deps) with OpenRouter base URL
 */

import { createClient } from '@/lib/supabase/server'
import OpenAI from 'openai'
import {
  isValidUUID, sanitizeForPrompt, sanitizeFilename,
  checkRateLimit, safeErrorMessage, LIMITS
} from '@/lib/security'

export const maxDuration = 60 // Vercel: allow up to 60s for long AI responses


const TEXT_MODEL   = 'openrouter/free'
const VISION_MODEL = 'openrouter/free'

const openai = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY || 'missing_key_build_placeholder',
  baseURL: 'https://openrouter.ai/api/v1',
  defaultHeaders: {
    'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL ?? 'https://studybuddy.yungswag.xyz',
    'X-Title': 'StudyBuddy',
  },
})

type AllowedRole = 'user' | 'assistant'
function isAllowedRole(r: unknown): r is AllowedRole {
  return r === 'user' || r === 'assistant'
}

const enc = new TextEncoder()
function sseEvent(obj: Record<string, unknown>): Uint8Array {
  return enc.encode(`data: ${JSON.stringify(obj)}\n\n`)
}

export async function POST(request: Request) {
  if (!process.env.OPENROUTER_API_KEY) {
    return new Response(JSON.stringify({ error: 'OpenRouter API key is not configured.' }), { status: 500 })
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
  }

  // Rate limit: 30 chat messages per 10 minutes per user
  if (!checkRateLimit(`chat:${user.id}`, 30, 10 * 60 * 1000)) {
    return new Response(
      JSON.stringify({ error: 'Too many messages. Please wait a moment.' }),
      { status: 429 }
    )
  }

  let body: any
  try {
    body = await request.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), { status: 400 })
  }

  const { messages, courseId, conversationId, files } = body

  // ── Input validation ─────────────────────────────────────────────────────
  if (!Array.isArray(messages) || !courseId) {
    return new Response(JSON.stringify({ error: 'Invalid request body' }), { status: 400 })
  }
  if (!isValidUUID(courseId)) {
    return new Response(JSON.stringify({ error: 'Invalid courseId' }), { status: 400 })
  }

  // Verify user owns the course
  const { data: course } = await supabase
    .from('courses')
    .select('id, name')
    .eq('id', courseId)
    .eq('user_id', user.id)
    .single()

  if (!course) {
    return new Response(JSON.stringify({ error: 'Course not found' }), { status: 404 })
  }

  // Verify conversationId ownership if provided
  if (conversationId !== undefined && conversationId !== null) {
    if (!isValidUUID(conversationId)) {
      return new Response(JSON.stringify({ error: 'Invalid conversationId' }), { status: 400 })
    }
    const { data: conv } = await supabase
      .from('chat_conversations')
      .select('id')
      .eq('id', conversationId)
      .eq('user_id', user.id)
      .eq('course_id', courseId)
      .single()
    if (!conv) {
      return new Response(JSON.stringify({ error: 'Conversation not found' }), { status: 404 })
    }
  }

  // ── Bound and sanitize messages ──────────────────────────────────────────
  const boundedMessages = messages
    .slice(-LIMITS.MAX_MESSAGES_COUNT)
    .filter((m: any) => isAllowedRole(m.role))
    .map((m: any) => ({
      role: m.role as AllowedRole,
      content: typeof m.content === 'string'
        ? m.content.slice(0, LIMITS.MAX_MESSAGE_LENGTH)
        : '',
    }))

  // ── Sanitize files ───────────────────────────────────────────────────────
  const rawFiles = Array.isArray(files) ? files.slice(0, LIMITS.MAX_FILES_COUNT) : []
  const sanitizedFiles = rawFiles.map((f: any) => ({
    name: sanitizeFilename(f.name),
    type: typeof f.type === 'string' ? f.type.slice(0, 100) : '',
    size: typeof f.size === 'number' ? f.size : 0,
    dataUrl: typeof f.dataUrl === 'string' && f.dataUrl.length <= LIMITS.MAX_DATAURL_BYTES
      ? f.dataUrl : undefined,
    text: typeof f.text === 'string'
      ? f.text.slice(0, LIMITS.MAX_TEXT_CONTENT)
      : undefined,
  }))

  const safeCourseName = sanitizeForPrompt(course.name, 200)

  const systemPrompt = `You are a helpful study assistant for the course "${safeCourseName}". 

Your role is to help the student understand course materials, answer questions, explain concepts, and provide study guidance.

Guidelines:
- Be encouraging and supportive
- Explain concepts clearly and simply
- Use examples when helpful
- If you don't know something, say so honestly
- Focus on helping the student learn and understand
- You should respond based on the language the student uses
- Incase the user asks about your info. You are StudyBuddy V2, Created by Mujeeb Ai`

  const imageFiles = sanitizedFiles.filter(f =>
    f.dataUrl && (f.type.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i.test(f.name))
  )
  const hasImages = imageFiles.length > 0
  const model = hasImages ? VISION_MODEL : TEXT_MODEL

  // ── Build OpenRouter messages ────────────────────────────────────────────
  const openRouterMessages: any[] = [{ role: 'system', content: systemPrompt }]

  for (let i = 0; i < boundedMessages.length - 1; i++) {
    openRouterMessages.push(boundedMessages[i])
  }

  const lastUserMsg = boundedMessages.at(-1)
  if (lastUserMsg) {
    const textContent = lastUserMsg.content
    const textFiles = sanitizedFiles.filter(f => f.text !== undefined)

    if (hasImages) {
      const parts: any[] = []
      let prompt = textContent
      if (textFiles.length > 0) {
        prompt += '\n\n' + textFiles.map((f: any) =>
          `[Document: ${f.name}]\n\`\`\`\n${f.text!.slice(0, 8000)}\n\`\`\``
        ).join('\n\n')
      }
      parts.push({ type: 'text', text: prompt.trim() || 'Analyze the attached image(s).' })
      for (const f of imageFiles) {
        parts.push({ type: 'image_url', image_url: { url: f.dataUrl } })
      }
      openRouterMessages.push({ role: 'user', content: parts })
    } else {
      let fullText = textContent
      if (textFiles.length > 0) {
        fullText += '\n\n' + textFiles.map((f: any) => {
          const preview = f.text!.slice(0, 8000)
          const truncated = f.text!.length > 8000 ? '\n\n[Content truncated]' : ''
          return `---\n[File: ${f.name}]\n\n${preview}${truncated}\n---`
        }).join('\n\n')
      }
      if (!fullText.trim()) {
        fullText = sanitizedFiles.length > 0
          ? `Attached: ${sanitizedFiles.map((f: any) => f.name).join(', ')}`
          : 'Hello'
      }
      openRouterMessages.push({ role: 'user', content: fullText })
    }
  }

  // ── Streaming response ───────────────────────────────────────────────────
  const stream = new ReadableStream({
    async start(controller) {
      let fullContent = ''

      try {
        const completion = await openai.chat.completions.create({
          model,
          messages: openRouterMessages,
          stream: true,
          max_tokens: 4096,
        })

        for await (const chunk of completion) {
          const delta = chunk.choices[0]?.delta?.content ?? ''
          if (delta) {
            fullContent += delta
            controller.enqueue(sseEvent({ type: 'delta', content: delta }))
          }
        }
      } catch (err: any) {
        const status = err?.status ?? err?.statusCode
        const msg = status === 429
          ? 'AI service is busy. Please try again in a moment.'
          : 'AI service is temporarily unavailable.'
        console.error('[chat] OpenAI/OpenRouter error:', err?.message ?? err)
        controller.enqueue(sseEvent({ type: 'error', message: msg }))
        controller.close()
        return
      }

      if (!fullContent) {
        controller.enqueue(sseEvent({ type: 'error', message: 'No response from AI.' }))
        controller.close()
        return
      }

      // ── Persist conversation after stream completes ──────────────────────
      // This does NOT block the stream — client already received all tokens.
      let convId: string | null = isValidUUID(conversationId) ? conversationId : null
      try {
        if (!convId) {
          const rawTitle = lastUserMsg?.content?.slice(0, 60) || sanitizedFiles[0]?.name || 'New Chat'
          const title = sanitizeForPrompt(rawTitle, 60)
          const { data: conv, error: convErr } = await supabase
            .from('chat_conversations')
            .insert({ course_id: courseId, user_id: user.id, title })
            .select('id')
            .single()
          if (!convErr && conv) convId = conv.id
        }

        if (convId) {
          const userContent = lastUserMsg?.content || sanitizedFiles.map((f: any) => f.name).join(', ') || ''
          const filesMeta = sanitizedFiles.map((f: any) => ({ name: f.name, type: f.type, size: f.size }))

          const userRow: any = {
            conversation_id: convId,
            user_id: user.id,
            role: 'user',
            content: userContent.slice(0, LIMITS.MAX_MESSAGE_LENGTH),
          }
          if (filesMeta.length > 0) userRow.metadata = { files: filesMeta }

          const assistantRow = {
            conversation_id: convId,
            user_id: user.id,
            role: 'assistant',
            content: fullContent.slice(0, LIMITS.MAX_MESSAGE_LENGTH * 4),
          }

          // Attempt insert with metadata, fallback without if column not yet added
          const { error: insertErr } = await supabase.from('chat_messages').insert([userRow, assistantRow])
          if (insertErr && insertErr.message?.includes('metadata')) {
            delete userRow.metadata
            await supabase.from('chat_messages').insert([userRow, assistantRow])
          }

          await supabase.from('chat_conversations')
            .update({ updated_at: new Date().toISOString() })
            .eq('id', convId)
            .eq('user_id', user.id)
        }
      } catch (dbErr) {
        console.error('[chat] DB persistence error:', dbErr)
      }

      controller.enqueue(sseEvent({ type: 'done', conversationId: convId }))
      controller.close()
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no', // disable nginx/proxy buffering
    },
  })
}
