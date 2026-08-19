'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { MarkdownRenderer } from '@/components/MarkdownRenderer'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Send, Loader2, Plus, MessageSquare, Trash2, ChevronLeft, ChevronRight, BookOpen, Paperclip, X, FileText, Pencil, Check, WifiOff, Mic, Music2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { formatDistanceToNow } from 'date-fns'

interface Message { id: string; role: 'user' | 'assistant'; content: string; files?: UploadedFile[] }
interface Conversation { id: string; title: string; updated_at: string }
interface UploadedFile { name: string; type: string; size: number; dataUrl?: string; text?: string; path?: string }
interface Material { id: string; name: string; file_path: string; mime_type: string | null; file_size: number | null; last_opened_at?: string }
interface Props { courseId: string; courseName: string; materials: Material[]; isOffline?: boolean }

// ── helpers ────────────────────────────────────────────────────────────────────
function isImgFile(type: string, name: string) { return type.startsWith('image/') || /\.(jpg|jpeg|png|gif|webp|bmp|svg|heic|heif)$/i.test(name) }
function isHeic(type: string, name: string) { return type === 'image/heic' || type === 'image/heif' || /\.(heic|heif)$/i.test(name) }
function isExtractable(type: string, name: string) {
  const ext = (name.split('.').pop() ?? '').toLowerCase()
  return ['pdf','docx','doc','xlsx','xls','ods','pptx','ppt','csv','txt','md','json','js','ts','py','html'].includes(ext)
    || type.startsWith('text/') || type === 'application/json' || type.includes('pdf') || type.includes('word') || type.includes('excel') || type.includes('presentation')
}
function isAudioFile(type: string, name: string) { return type.startsWith('audio/') || /\.(mp3|m4a|wav|flac|ogg|aac)$/i.test(name) }
function isVideoFile(type: string, name: string) { return type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(name) }

async function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = e => res(e.target?.result as string); r.onerror = rej; r.readAsDataURL(blob) })
}
async function convertHeic(blob: Blob): Promise<Blob> {
  const h = (await import('heic2any')).default; return await h({ blob, toType: 'image/jpeg', quality: 0.85 }) as Blob
}

async function processDeviceFile(file: File): Promise<UploadedFile> {
  const base: UploadedFile = { name: file.name, type: file.type || 'application/octet-stream', size: file.size }
  if (isImgFile(file.type, file.name)) {
    let blob: Blob = file; if (isHeic(file.type, file.name)) { try { blob = await convertHeic(file) } catch {} }
    return { ...base, type: isHeic(file.type, file.name) ? 'image/jpeg' : file.type, dataUrl: await toDataUrl(blob) }
  }
  if (file.type.startsWith('text/') || file.type === 'application/json') { return { ...base, text: (await file.text()).slice(0, 30000) } }
  // Audio / video / PDF from device → base64 so API can reference it
  return { ...base, dataUrl: await toDataUrl(file) }
}

async function extractMaterial(fp: string, mime: string, fn: string) {
  try { const r = await fetch('/api/extract', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ filePath: fp, mimeType: mime, fileName: fn }) }); return await r.json() }
  catch { return { error: 'Network error during extraction' } }
}

// Auto-resize textarea
function useAutoResize(ref: React.RefObject<HTMLTextAreaElement>, value: string) {
  useEffect(() => {
    const el = ref.current; if (!el) return
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 160) + 'px'
  }, [value, ref])
}

// ── component ──────────────────────────────────────────────────────────────────
export function AIAssistantPanel({ courseId, courseName, materials, isOffline }: Props) {
  const t = useTranslations()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [activeConvId, setActiveConvId] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  // pendingFiles persists across chat switches
  const [pendingFiles, setPendingFiles] = useState<UploadedFile[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [processingFile, setProcessingFile] = useState(false)
  const [processingLabel, setProcessingLabel] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const lastConvKey = `ai-last-conv-${courseId}`
  const filesMetaKey = (convId: string) => `ai-files-${courseId}-${convId}`

  useAutoResize(textareaRef as React.RefObject<HTMLTextAreaElement>, input)

  const fetchConversations = useCallback(async () => {
    const supabase = createClient()
    const { data } = await supabase.from('chat_conversations')
      .select('id, title, updated_at').eq('course_id', courseId).order('updated_at', { ascending: false })
    setConversations(data || [])
  }, [courseId])

  useEffect(() => {
    fetchConversations().then(() => {
      const lastId = localStorage.getItem(lastConvKey)
      if (lastId) loadConversation(lastId)
    })
  }, [courseId])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, sending])

  async function loadConversation(convId: string) {
    setLoadingHistory(true); setActiveConvId(convId)
    localStorage.setItem(lastConvKey, convId)
    const supabase = createClient()
    let data: any[] | null = null
    const { data: withMeta, error: metaErr } = await supabase.from('chat_messages')
      .select('id, role, content, metadata').eq('conversation_id', convId).order('created_at', { ascending: true })
    if (metaErr) {
      const { data: plainData } = await supabase.from('chat_messages')
        .select('id, role, content').eq('conversation_id', convId).order('created_at', { ascending: true })
      data = plainData
    } else {
      data = withMeta
    }

    // Restore file metadata from DB or localStorage fallback
    const storedFiles = JSON.parse(localStorage.getItem(filesMetaKey(convId)) ?? '{}')
    const enriched = (data || []).map((m: any) => {
      const base = { ...m, id: m.id ?? `msg-${m.role}-${m.created_at ?? Math.random()}` }
      if (m.metadata?.files && Array.isArray(m.metadata.files)) {
        return { ...base, files: m.metadata.files }
      }
      if (storedFiles[m.id]) {
        return { ...base, files: storedFiles[m.id] }
      }
      return base
    })
    setMessages(enriched)
    setLoadingHistory(false)
  }

  function startNewChat() {
    setActiveConvId(null); setMessages([]); setInput('')
    localStorage.removeItem(lastConvKey)
    // pendingFiles persist — user may want to ask about the same doc in a new chat
  }

  async function deleteConversation(convId: string) {
    const supabase = createClient()
    await supabase.from('chat_conversations').delete().eq('id', convId)
    localStorage.removeItem(filesMetaKey(convId))
    if (activeConvId === convId) startNewChat()
    setConversations(prev => prev.filter(c => c.id !== convId))
    toast.success('Conversation deleted')
  }

  async function addDeviceFiles(files: File[]) {
    const valid = files.filter(f => { if (f.size > 25 * 1024 * 1024) { toast.error(`${f.name} exceeds 25 MB`); return false }; return true })
    if (!valid.length) return
    setProcessingFile(true); setProcessingLabel(`Processing ${valid.length} file${valid.length > 1 ? 's' : ''}…`)
    const results = await Promise.all(valid.map(processDeviceFile))
    setPendingFiles(prev => [...prev, ...results])
    setProcessingFile(false); setProcessingLabel('')
    toast.success(`${valid.length} file${valid.length > 1 ? 's' : ''} added to message`)
  }

  function handleFileDrop(e: React.DragEvent) { e.preventDefault(); setIsDragging(false); const f = Array.from(e.dataTransfer.files); if (f.length) addDeviceFiles(f) }

  async function addMaterialToChat(mat: Material) {
    setProcessingFile(true); setProcessingLabel(`Loading "${mat.name}"…`)
    const mime = mat.mime_type ?? ''
    if (isImgFile(mime, mat.name)) {
      const supabase = createClient()
      const { data } = await supabase.storage.from('course-materials').createSignedUrl(mat.file_path, 120)
      if (!data?.signedUrl) { toast.error('Could not load file'); setProcessingFile(false); setProcessingLabel(''); return }
      setProcessingLabel(`Converting "${mat.name}"…`)
      let blob = await (await fetch(data.signedUrl)).blob()
      if (isHeic(mime, mat.name)) { try { blob = await convertHeic(blob) } catch {} }
      const dataUrl = await toDataUrl(blob)
      setPendingFiles(prev => [...prev, { name: mat.name, type: isHeic(mime, mat.name) ? 'image/jpeg' : mime, size: mat.file_size ?? 0, dataUrl }])
      toast.success(`"${mat.name}" ready`)
    } else if (isAudioFile(mime, mat.name) || isVideoFile(mime, mat.name)) {
      const supabase = createClient()
      const { data } = await supabase.storage.from('course-materials').createSignedUrl(mat.file_path, 120)
      if (!data?.signedUrl) { toast.error('Could not load file'); setProcessingFile(false); setProcessingLabel(''); return }
      const blob = await (await fetch(data.signedUrl)).blob()
      const dataUrl = await toDataUrl(blob)
      setPendingFiles(prev => [...prev, { name: mat.name, type: mime, size: mat.file_size ?? 0, dataUrl }])
      toast.success(`"${mat.name}" ready — ask the AI to describe or transcribe it`)
    } else if (isExtractable(mime, mat.name)) {
      setProcessingLabel(`Extracting text from "${mat.name}"…`)
      const result = await extractMaterial(mat.file_path, mime, mat.name)
      if (result.error && !result.text) { toast.error(`Could not read "${mat.name}": ${result.error}`); setProcessingFile(false); setProcessingLabel(''); return }
      if (result.warning) toast.warning(result.warning)
      if (result.truncated) toast.info(`"${mat.name}" is large — content was trimmed to fit`)
      setPendingFiles(prev => [...prev, { name: mat.name, type: mime, size: mat.file_size ?? 0, text: result.text || '[Empty document]' }])
      toast.success(`"${mat.name}" extracted ✓`)
    } else {
      toast.warning(`"${mat.name}" — this file type cannot be sent to the AI`)
    }
    setProcessingFile(false); setProcessingLabel('')
  }

  // ── SSE stream consumer ──────────────────────────────────────────────────
  async function consumeStream(
    res: Response,
    assistantMsgId: string,
    onDone: (convId: string | null) => void,
    onError: (msg: string) => void
  ) {
    if (!res.body) throw new Error('No response body')
    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const jsonStr = line.slice(6).trim()
          if (!jsonStr) continue
          try {
            const event = JSON.parse(jsonStr)
            if (event.type === 'delta') {
              setMessages(prev => prev.map(m =>
                m.id === assistantMsgId ? { ...m, content: m.content + event.content } : m
              ))
            } else if (event.type === 'done') {
              onDone(event.conversationId ?? null)
            } else if (event.type === 'error') {
              onError(event.message ?? 'AI service error')
            }
          } catch { /* malformed SSE line — skip */ }
        }
      }
      // flush remaining buffer
      if (buffer.startsWith('data: ')) {
        try { const e = JSON.parse(buffer.slice(6).trim()); if (e.type === 'done') onDone(e.conversationId ?? null) } catch {}
      }
    } finally {
      reader.releaseLock()
    }
  }

  async function handleSend() {
    if ((!input.trim() && pendingFiles.length === 0) || sending) return
    const userText = input.trim(); setInput(''); setSending(true)
    const filesToSend = [...pendingFiles]; setPendingFiles([])
    const msgId = String(Date.now())
    const assistantMsgId = String(Date.now() + 1)
    const prevMessages = messages
    const newMessages: Message[] = [...messages, { id: msgId, role: 'user', content: userText, files: filesToSend.length > 0 ? filesToSend : undefined }]
    setMessages(newMessages)

    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages.map(m => ({ role: m.role, content: m.content })), courseId, conversationId: activeConvId, courseName, files: filesToSend }) })

      if (!res.ok || !res.body) {
        let errMsg = 'AI request failed'
        try { const d = await res.json(); errMsg = d.error || errMsg } catch {}
        throw new Error(errMsg)
      }

      // Insert empty assistant slot — will fill via streaming
      setMessages(prev => [...prev, { id: assistantMsgId, role: 'assistant', content: '' }])
      setStreamingMsgId(assistantMsgId)

      let resolvedConvId: string | null = activeConvId
      let streamError: string | null = null

      await consumeStream(res, assistantMsgId,
        (newConvId) => {
          resolvedConvId = newConvId
          if (!activeConvId && newConvId) {
            setActiveConvId(newConvId)
            localStorage.setItem(lastConvKey, newConvId)
          }
          fetchConversations()
          // Persist file metadata
          if (filesToSend.length > 0 && newConvId) {
            const storedFiles = JSON.parse(localStorage.getItem(filesMetaKey(newConvId)) ?? '{}')
            storedFiles[msgId] = filesToSend.map(f => ({ name: f.name, type: f.type, size: f.size }))
            try { localStorage.setItem(filesMetaKey(newConvId), JSON.stringify(storedFiles)) } catch {}
          } else if (filesToSend.length > 0 && resolvedConvId) {
            const storedFiles = JSON.parse(localStorage.getItem(filesMetaKey(resolvedConvId)) ?? '{}')
            storedFiles[msgId] = filesToSend.map(f => ({ name: f.name, type: f.type, size: f.size }))
            try { localStorage.setItem(filesMetaKey(resolvedConvId), JSON.stringify(storedFiles)) } catch {}
          }
        },
        (errMsg) => { streamError = errMsg }
      )
      if (streamError) throw new Error(streamError)
    } catch (err: any) {
      toast.error(err.message || 'Failed to get a response')
      setMessages(prev => {
        const withoutSlot = prev.filter(m => m.id !== assistantMsgId)
        return withoutSlot.length !== prev.length ? withoutSlot : prevMessages
      })
      setPendingFiles(filesToSend)
    } finally {
      setStreamingMsgId(null)
      setSending(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
  }

  // Edit prompt
  function startEdit(msg: Message) { setEditingId(msg.id); setEditText(msg.content) }
  function cancelEdit() { setEditingId(null); setEditText('') }
  async function submitEdit(msg: Message) {
    if (!editText.trim()) return
    const idx = messages.findIndex(m => m.id === msg.id)
    const truncated = messages.slice(0, idx)
    const userText = editText.trim(); setEditingId(null); setEditText(''); setSending(true)

    // Clean up superseded messages in DB if editing in an existing conversation
    if (activeConvId) {
      const supersededIds = messages.slice(idx).map(m => m.id).filter(id => /^[0-9a-f-]{36}$/i.test(id))
      if (supersededIds.length > 0) {
        const supabase = createClient()
        await supabase.from('chat_messages').delete().in('id', supersededIds)
      }
    }

    const newMessages: Message[] = [...truncated, { id: String(Date.now()), role: 'user', content: userText }]
    const assistantMsgId = String(Date.now() + 1)
    setMessages(newMessages)
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newMessages.map(m => ({ role: m.role, content: m.content })), courseId, conversationId: activeConvId, courseName, files: [] }) })

      if (!res.ok || !res.body) {
        let errMsg = 'AI request failed'
        try { const d = await res.json(); errMsg = d.error || errMsg } catch {}
        throw new Error(errMsg)
      }

      setMessages(prev => [...prev, { id: assistantMsgId, role: 'assistant', content: '' }])
      setStreamingMsgId(assistantMsgId)
      let streamError: string | null = null

      await consumeStream(res, assistantMsgId,
        (newConvId) => {
          if (!activeConvId && newConvId) { setActiveConvId(newConvId); localStorage.setItem(lastConvKey, newConvId) }
          fetchConversations()
        },
        (errMsg) => { streamError = errMsg }
      )
      if (streamError) throw new Error(streamError)
    } catch (err: any) {
      toast.error(err.message || 'Failed')
      setMessages(truncated)
    } finally {
      setStreamingMsgId(null)
      setSending(false)
    }
  }

  // Materials sorted by last_opened desc
  const sortedMaterials = [...materials].sort((a, b) =>
    new Date(b.last_opened_at ?? 0).getTime() - new Date(a.last_opened_at ?? 0).getTime()
  )

  function fileTypeIcon(f: UploadedFile) {
    if (isAudioFile(f.type, f.name)) return <Mic className="h-2.5 w-2.5" />
    if (isVideoFile(f.type, f.name)) return <Music2 className="h-2.5 w-2.5" />
    return <Paperclip className="h-2.5 w-2.5" />
  }

  return (
    <div className="flex h-full bg-background">
      {/* ── History sidebar ── */}
      <div className={cn('flex flex-col border-r bg-muted/20 transition-all duration-200 shrink-0 overflow-hidden', historyOpen ? 'w-48' : 'w-0')}>
        <div className="p-2 border-b shrink-0">
          <Button size="sm" variant="outline" className="w-full text-xs h-7" onClick={startNewChat}>
            <Plus className="h-3 w-3 mr-1" />{t('course.newChat')}
          </Button>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-1.5 space-y-0.5">
            {conversations.length === 0 && <p className="text-[10px] text-muted-foreground text-center py-4 px-2">{t('course.noChatHistory')}</p>}
            {conversations.map(conv => (
              <div key={conv.id} role="button" tabIndex={0}
                onClick={() => loadConversation(conv.id)}
                onKeyDown={e => e.key === 'Enter' && loadConversation(conv.id)}
                className={cn('w-full text-left rounded px-2 py-1.5 text-[11px] transition-colors group relative cursor-pointer select-none outline-none focus-visible:ring-1 focus-visible:ring-primary',
                  activeConvId === conv.id ? 'bg-primary text-primary-foreground' : 'hover:bg-accent')}>
                <div className="flex items-start gap-1.5 pr-5">
                  <MessageSquare className="h-2.5 w-2.5 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="truncate font-medium leading-tight">{conv.title}</p>
                    <p className={cn('text-[9px] mt-0.5', activeConvId === conv.id ? 'text-primary-foreground/60' : 'text-muted-foreground')}>
                      {formatDistanceToNow(new Date(conv.updated_at), { addSuffix: true })}
                    </p>
                  </div>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <span role="button" tabIndex={0} onClick={e => e.stopPropagation()} onKeyDown={e => e.key === 'Enter' && e.stopPropagation()}
                      className={cn('absolute right-1 top-1/2 -translate-y-1/2 rounded p-0.5 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer',
                        activeConvId === conv.id ? 'hover:bg-primary-foreground/20 text-primary-foreground' : 'hover:bg-destructive/20 text-destructive')}>
                      <Trash2 className="h-2.5 w-2.5" />
                    </span>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Delete conversation?</AlertDialogTitle><AlertDialogDescription>This cannot be undone.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => deleteConversation(conv.id)} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            ))}
          </div>
        </ScrollArea>
      </div>

      {/* ── Main chat ── */}
      <div className="flex-1 flex flex-col min-w-0 relative"
        onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleFileDrop}>

        {/* Header */}
        <div className="flex items-center gap-2 px-3 py-2 border-b bg-muted/10 shrink-0">
          <button
            data-tour="ai-history"
            onClick={() => setHistoryOpen(v => !v)}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors px-1.5 py-0.5 rounded border border-border/50 hover:bg-muted"
            title={t('course.chatHistory')}
          >
            {historyOpen ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            <span className="text-[10px] font-medium">{t('course.chatHistory')}</span>
          </button>
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('course.assistant')}</span>
          <div className="flex-1" />
          {isOffline && <span title="Offline"><WifiOff className="h-3.5 w-3.5 text-amber-500" /></span>}
          <Button size="sm" variant="ghost" className="h-6 text-[10px] gap-1 px-2" onClick={startNewChat}>
            <Plus className="h-2.5 w-2.5" />{t('course.newChat')}
          </Button>
        </div>

        {/* Processing indicator */}
        {processingFile && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-primary/5 border-b shrink-0">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
            <span className="text-xs text-primary font-medium">{processingLabel || 'Processing file…'}</span>
          </div>
        )}

        {/* Drop overlay */}
        {isDragging && (
          <div className="absolute inset-0 z-50 bg-primary/10 border-2 border-dashed border-primary flex items-center justify-center pointer-events-none">
            <div className="text-center"><Paperclip className="h-8 w-8 text-primary mx-auto mb-2" /><p className="text-sm font-medium text-primary">{t('course.dropFilesHere')}</p></div>
          </div>
        )}

        {/* Messages */}
        <ScrollArea className="flex-1">
          <div className="p-3 space-y-3">
            {loadingHistory ? <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
            : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center px-4">
                <div className="rounded-full bg-primary/10 p-4 mb-3"><BookOpen className="h-7 w-7 text-primary" /></div>
                <h3 className="font-semibold text-sm mb-1 text-foreground">{t('course.assistant')}</h3>
                <p className="text-xs text-muted-foreground max-w-xs mb-4">{t('course.askQuestion')}</p>
                {/* Quick-add materials */}
                {sortedMaterials.length > 0 && (
                  <div className="w-full">
                    <p className="text-[10px] text-muted-foreground mb-1.5 uppercase tracking-wide font-medium">Send a material to AI</p>
                    <div className="space-y-0.5">
                      {sortedMaterials.slice(0, 6).map(m => (
                        <button key={m.id} onClick={() => addMaterialToChat(m)} disabled={processingFile || isOffline}
                          className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs bg-muted/50 hover:bg-muted transition-colors text-left disabled:opacity-50">
                          <FileText className="h-3 w-3 text-primary shrink-0" />
                          <span className="truncate text-foreground">{m.name}</span>
                          {processingFile && <Loader2 className="h-2.5 w-2.5 animate-spin ml-auto shrink-0" />}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                {messages.map(msg => (
                  <div key={msg.id} className={cn('flex gap-2 group', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                    {msg.role === 'assistant' && <Avatar className="h-6 w-6 shrink-0 mt-0.5"><AvatarFallback className="bg-primary text-primary-foreground text-[10px]">AI</AvatarFallback></Avatar>}
                    <div className={cn('rounded-2xl max-w-[88%] text-xs relative', msg.role === 'user' ? 'bg-primary text-primary-foreground px-3 py-2 rounded-br-sm' : 'bg-muted px-3 py-2 rounded-bl-sm')}>
                      {/* File chips */}
                      {msg.files && msg.files.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-1.5">
                          {msg.files.map((f, fi) => (
                            <span key={fi} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-primary-foreground/20 text-[10px]">
                              {fileTypeIcon(f)}{f.name}
                            </span>
                          ))}
                        </div>
                      )}
                      {/* Edit mode */}
                      {editingId === msg.id ? (
                        <div className="space-y-1.5">
                          <textarea
                            value={editText}
                            onChange={e => setEditText(e.target.value)}
                            className="w-full min-h-[60px] max-h-40 resize-none text-xs bg-primary-foreground/10 border border-primary-foreground/30 text-inherit rounded p-1.5 outline-none"
                            autoFocus
                          />
                          <div className="flex gap-1.5 justify-end">
                            <button onClick={cancelEdit} className="text-[10px] text-primary-foreground/70 hover:text-primary-foreground">Cancel</button>
                            <button onClick={() => submitEdit(msg)} className="text-[10px] font-medium flex items-center gap-0.5 text-primary-foreground">
                              <Check className="h-3 w-3" />Send
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {msg.role === 'assistant'
                            ? <><MarkdownRenderer content={msg.content} />{streamingMsgId === msg.id && msg.content && <span className="inline-block w-0.5 h-3 ml-0.5 bg-primary/70 animate-pulse align-middle" />}</>
                            : <p className="whitespace-pre-wrap leading-relaxed">{msg.content || '(file sent)'}</p>}
                          {msg.role === 'user' && !sending && (
                            <button onClick={() => startEdit(msg)}
                              className="absolute -top-1 -left-6 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted text-muted-foreground" title="Edit">
                              <Pencil className="h-2.5 w-2.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                    {msg.role === 'user' && <Avatar className="h-6 w-6 shrink-0 mt-0.5"><AvatarFallback className="bg-secondary text-secondary-foreground text-[10px]">Me</AvatarFallback></Avatar>}
                  </div>
                ))}
                {sending && !streamingMsgId && (
                  <div className="flex gap-2 justify-start">
                    <Avatar className="h-6 w-6 shrink-0"><AvatarFallback className="bg-primary text-primary-foreground text-[10px]">AI</AvatarFallback></Avatar>
                    <div className="bg-muted rounded-2xl rounded-bl-sm px-3 py-2.5 flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary/60 animate-bounce [animation-delay:0ms]" />
                      <span className="h-1.5 w-1.5 rounded-full bg-primary/60 animate-bounce [animation-delay:150ms]" />
                      <span className="h-1.5 w-1.5 rounded-full bg-primary/60 animate-bounce [animation-delay:300ms]" />
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={bottomRef} />
          </div>
        </ScrollArea>

        {/* Pending files — persists across chats */}
        {pendingFiles.length > 0 && (
          <div className="px-3 py-1.5 border-t bg-muted/20 flex flex-wrap gap-1.5 shrink-0">
            {pendingFiles.map((f, i) => (
              <span key={i} className="inline-flex items-center gap-1 bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[10px] font-medium">
                {fileTypeIcon(f)}
                <span className="max-w-[110px] truncate">{f.name}</span>
                <button onClick={() => setPendingFiles(prev => prev.filter((_, pi) => pi !== i))} className="ml-0.5 hover:text-destructive">
                  <X className="h-2.5 w-2.5" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Input */}
        <div className="border-t p-2 shrink-0">
          {isOffline ? (
            <div className="flex items-center gap-2 justify-center py-2 text-xs text-amber-600 dark:text-amber-400">
              <WifiOff className="h-3.5 w-3.5" /><span>AI chat requires an internet connection</span>
            </div>
          ) : (
            <>
              <div className="flex gap-1.5 items-end">
                <button onClick={() => fileInputRef.current?.click()} disabled={processingFile}
                  className="shrink-0 text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded hover:bg-muted disabled:opacity-40" title="Attach file">
                  {processingFile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
                </button>
                {/* Auto-expanding textarea */}
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={t('course.askQuestion')}
                  rows={1}
                  className="flex-1 resize-none text-xs bg-background text-foreground border border-input rounded-md px-3 py-2 focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-muted-foreground overflow-hidden leading-relaxed"
                  style={{ minHeight: '38px', maxHeight: '160px' }}
                />
                <Button onClick={handleSend} disabled={(!input.trim() && pendingFiles.length === 0) || sending} size="icon" className="shrink-0 h-9 w-9">
                  {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                </Button>
              </div>
              <input ref={fileInputRef} type="file" multiple className="hidden"
                accept="image/*,.heic,.heif,.pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.csv,.txt,.md,.json,.mp3,.m4a,.wav,.flac,.ogg,.mp4,.mov,.webm,.mkv"
                onChange={e => { const f = Array.from(e.target.files || []); if (f.length) addDeviceFiles(f); e.target.value = '' }} />
            </>
          )}
          {/* Branding */}
          <p className="text-center text-[9px] text-muted-foreground/50 mt-1 select-none">Powered by Mujeeb AI</p>
        </div>
      </div>
    </div>
  )
}
