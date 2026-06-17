import { useReducer, useCallback } from 'react';
import { detectImage, detectBatch, detectVideo } from '../api/index';

const initialState = {
  task: 'construction',
  mode: 'image',
  files: [],
  previews: [],
  conf: 0.5,
  iou: 0.7,
  loading: false,
  progress: 0,
  results: null,
  error: null,
};

function reducer(state, action) {
  switch (action.type) {
    case 'SET_TASK':
      return { ...state, task: action.payload, results: null, error: null };
    case 'SET_MODE':
      return { ...state, mode: action.payload, files: [], previews: [], results: null, error: null };
    case 'SET_FILES': {
      const previews = action.payload.map((f) => URL.createObjectURL(f));
      // Clean up old previews
      state.previews.forEach((u) => URL.revokeObjectURL(u));
      return { ...state, files: action.payload, previews, results: null, error: null };
    }
    case 'SET_CONF':
      return { ...state, conf: action.payload };
    case 'SET_IOU':
      return { ...state, iou: action.payload };
    case 'START':
      return { ...state, loading: true, progress: 0, results: null, error: null };
    case 'PROGRESS':
      return { ...state, progress: action.payload };
    case 'SUCCESS':
      return { ...state, loading: false, progress: 100, results: action.payload, error: null };
    case 'ERROR':
      return { ...state, loading: false, progress: 0, error: action.payload };
    case 'CLEAR':
      state.previews.forEach((u) => URL.revokeObjectURL(u));
      return { ...state, files: [], previews: [], results: null, error: null, progress: 0 };
    default:
      return state;
  }
}

export function useDetection() {
  const [state, dispatch] = useReducer(reducer, initialState);

  const detect = useCallback(async () => {
    if (state.files.length === 0) return;
    dispatch({ type: 'START' });

    try {
      let res;
      if (state.mode === 'image') {
        res = await detectImage(state.task, state.files[0], state.conf, state.iou);
      } else if (state.mode === 'batch') {
        res = await detectBatch(state.task, state.files, state.conf, state.iou);
      } else {
        res = await detectVideo(state.task, state.files[0], state.conf, state.iou);
      }
      dispatch({ type: 'SUCCESS', payload: res.data });
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || '检测请求失败';
      dispatch({ type: 'ERROR', payload: msg });
    }
  }, [state.task, state.mode, state.files, state.conf, state.iou]);

  return { state, dispatch, detect };
}
