import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 600000,
});

// ── 健康检查 ──
export const healthCheck = () => api.get('/health');

// ── 模型信息 ──
export const getModelInfo = (task) => api.get(`/model-info/${task}`);

// ── 单张图片检测 ──
export const detectImage = (task, file, conf = 0.5, iou = 0.7) => {
  const form = new FormData();
  form.append('file', file);
  form.append('conf', String(conf));
  form.append('iou', String(iou));
  return api.post(`/${task}/detect`, form);
};

// ── 批量图片检测 ──
export const detectBatch = (task, files, conf = 0.5, iou = 0.7) => {
  const form = new FormData();
  files.forEach((f) => form.append('files', f));
  form.append('conf', String(conf));
  form.append('iou', String(iou));
  return api.post(`/${task}/detect-batch`, form);
};

// ── 视频检测 ──
export const detectVideo = (task, file, conf = 0.5, iou = 0.7) => {
  const form = new FormData();
  form.append('file', file);
  form.append('conf', String(conf));
  form.append('iou', String(iou));
  return api.post(`/${task}/detect-video`, form);
};

// ── AI 分析 ──
export const aiAnalyzeQuality = (task, imageBase64, detectionData) =>
  api.post('/llm/analyze', { task, annotated_image_base64: imageBase64, detection_data: detectionData, type: 'quality' });

export const aiAnalyzeRisk = (task, imageBase64, detectionData) =>
  api.post('/llm/analyze', { task, annotated_image_base64: imageBase64, detection_data: detectionData, type: 'risk' });

export const aiChat = (task, imageBase64, detectionData, question, mode = 'direct') =>
  api.post('/llm/chat', { task, annotated_image_base64: imageBase64, detection_data: detectionData, question, mode });

export const aiStatus = () => api.get('/llm/status');
