import { api } from './client'
import type { AiQuota } from './dashboards'
import type { TemplateContent } from '../../types/template'

export interface AiTemplateRequest {
  /** 1-500 characters. */
  prompt: string
  /** "Modify with AI": the template being changed. Sent as data, never as instructions. */
  currentContent?: TemplateContent
}

export const templateApi = {
  /** `POST /ai/template` (auth required). The content is sanitised server-side, and
   *  checked again by the caller. Errors: see `aiErrorMessage(err, 'template')`. */
  generate(payload: AiTemplateRequest, token: string, signal?: AbortSignal) {
    return api.post<{ name: string; content: TemplateContent; quota?: AiQuota }>('/ai/template', payload, token, signal)
  },
}
