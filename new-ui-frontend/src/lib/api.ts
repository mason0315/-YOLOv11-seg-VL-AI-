import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
  timeout: 600000, // 10 minutes for video processing
})

// ── Health ──
export const healthCheck = () => api.get('/health')

// ── Model Info ──
export const getModelInfo = (task: string) => api.get(`/model-info/${task}`)

// ── Single Image Detection ──
export const detectImage = (
  task: string,
  file: File,
  conf = 0.5,
  iou = 0.7
) => {
  const form = new FormData()
  form.append('file', file)
  form.append('conf', String(conf))
  form.append('iou', String(iou))
  return api.post(`/${task}/detect`, form)
}

// ── Batch Detection ──
export const detectBatch = (
  task: string,
  files: File[],
  conf = 0.5,
  iou = 0.7
) => {
  const form = new FormData()
  files.forEach((f) => form.append('files', f))
  form.append('conf', String(conf))
  form.append('iou', String(iou))
  return api.post(`/${task}/detect-batch`, form)
}

// ── Video Detection ──
export const detectVideo = (
  task: string,
  file: File,
  conf = 0.5,
  iou = 0.7
) => {
  const form = new FormData()
  form.append('file', file)
  form.append('conf', String(conf))
  form.append('iou', String(iou))
  return api.post(`/${task}/detect-video`, form)
}

// ── AI Analysis ──
export const aiAnalyzeQuality = (
  task: string,
  imageBase64: string,
  detectionData: unknown
) =>
  api.post('/llm/analyze', {
    task,
    annotated_image_base64: imageBase64,
    detection_data: detectionData,
    type: 'quality',
  })

export const aiAnalyzeRisk = (
  task: string,
  imageBase64: string,
  detectionData: unknown
) =>
  api.post('/llm/analyze', {
    task,
    annotated_image_base64: imageBase64,
    detection_data: detectionData,
    type: 'risk',
  })

export const aiChat = (
  task: string,
  imageBase64: string,
  detectionData: unknown,
  question: string,
  mode: 'direct' | 'deep' = 'direct'
) =>
  api.post('/llm/chat', {
    task,
    annotated_image_base64: imageBase64,
    detection_data: detectionData,
    question,
    mode,
  })

export const aiStatus = () => api.get('/llm/status')

export default api
