-- Migration 004: Add performance indexes and message metadata
-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql

-- 1. Add metadata column to chat_messages for attachments and context
ALTER TABLE public.chat_messages
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- 2. Performance indexes on foreign keys
CREATE INDEX IF NOT EXISTS idx_courses_user_id
ON public.courses(user_id);

CREATE INDEX IF NOT EXISTS idx_course_materials_course_id
ON public.course_materials(course_id);

CREATE INDEX IF NOT EXISTS idx_course_materials_user_id
ON public.course_materials(user_id);

CREATE INDEX IF NOT EXISTS idx_chat_conversations_course_id
ON public.chat_conversations(course_id);

CREATE INDEX IF NOT EXISTS idx_chat_conversations_user_id
ON public.chat_conversations(user_id);

CREATE INDEX IF NOT EXISTS idx_chat_messages_conversation_id
ON public.chat_messages(conversation_id);

CREATE INDEX IF NOT EXISTS idx_chat_messages_user_id
ON public.chat_messages(user_id);

CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at
ON public.chat_messages(created_at ASC);
