'use client'

import { useState, useRef, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import {
  FileText, Upload, Loader2, Trash2, File,
  FileImage, FileVideo, FileAudio, Download,
} from 'lucide-react'
import { toast } from 'sonner'
import { formatDistanceToNow } from 'date-fns'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'

interface Material {
  id: string
  name: string
  file_path: string
  file_size: number | null
  mime_type: string | null
  created_at: string
}

interface MaterialsListProps {
  courseId: string
  materials: Material[]
  onMaterialsChange: () => void
}

function formatFileSize(bytes: number | null) {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function FileIcon({ mimeType }: { mimeType: string | null }) {
  if (!mimeType) return <File className="h-4 w-4" />
  if (mimeType.startsWith('image/')) return <FileImage className="h-4 w-4" />
  if (mimeType.startsWith('video/')) return <FileVideo className="h-4 w-4" />
  if (mimeType.startsWith('audio/')) return <FileAudio className="h-4 w-4" />
  if (mimeType === 'application/pdf') return <FileText className="h-4 w-4 text-red-500" />
  return <FileText className="h-4 w-4" />
}

export function MaterialsList({ courseId, materials, onMaterialsChange }: MaterialsListProps) {
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const uploadFile = useCallback(async (file: File) => {
    setUploading(true)
    const formData = new FormData()
    formData.append('file', file)
    formData.append('courseId', courseId)

    const res = await fetch('/api/upload', { method: 'POST', body: formData })
    const data = await res.json()

    if (!res.ok) {
      toast.error(data.error || 'Upload failed')
    } else {
      toast.success(`"${file.name}" uploaded successfully`)
      onMaterialsChange()
    }
    setUploading(false)
  }, [courseId, onMaterialsChange])

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || [])
    files.forEach(uploadFile)
    e.target.value = ''
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    const files = Array.from(e.dataTransfer.files)
    files.forEach(uploadFile)
  }

  async function handleDelete(materialId: string) {
    const res = await fetch('/api/upload', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ materialId }),
    })
    if (!res.ok) {
      toast.error('Failed to delete material')
    } else {
      toast.success('Material deleted')
      onMaterialsChange()
    }
  }

  async function handleDownload(material: Material) {
    const supabase = createClient()
    const { data, error } = await supabase.storage
      .from('course-materials')
      .createSignedUrl(material.file_path, 60)

    if (error || !data?.signedUrl) {
      toast.error('Failed to generate download link')
      return
    }
    const a = document.createElement('a')
    a.href = data.signedUrl
    a.download = material.name
    a.click()
  }

  return (
    <div className="flex flex-col h-full">
      {/* Upload zone */}
      <div className="p-3 border-b">
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => !uploading && fileInputRef.current?.click()}
          className={cn(
            'border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors',
            dragOver ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/50',
            uploading && 'cursor-not-allowed opacity-60'
          )}
        >
          {uploading ? (
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Uploading...
            </div>
          ) : (
            <>
              <Upload className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
              <p className="text-xs font-medium">Click or drag to upload</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                PDF, DOCX, images, video, audio (max 50MB)
              </p>
            </>
          )}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          multiple
          onChange={handleFileChange}
          accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,image/*,video/*,audio/*"
        />
      </div>

      {/* Materials list */}
      <ScrollArea className="flex-1">
        <div className="p-2">
          {materials.length === 0 ? (
            <div className="text-center py-10">
              <File className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
              <p className="text-xs text-muted-foreground">No materials uploaded yet</p>
            </div>
          ) : (
            <div className="space-y-1">
              {materials.map((mat) => (
                <div
                  key={mat.id}
                  className="group flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-accent transition-colors"
                >
                  <div className="text-muted-foreground shrink-0">
                    <FileIcon mimeType={mat.mime_type} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{mat.name}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {formatFileSize(mat.file_size)} · {formatDistanceToNow(new Date(mat.created_at), { addSuffix: true })}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => handleDownload(mat)}
                      title="Download"
                    >
                      <Download className="h-3 w-3" />
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive hover:text-destructive" title="Delete">
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Material</AlertDialogTitle>
                          <AlertDialogDescription>
                            Are you sure you want to delete &quot;{mat.name}&quot;? This cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleDelete(mat.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
