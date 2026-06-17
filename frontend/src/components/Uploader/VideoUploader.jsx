import React from 'react';
import DropZone from './DropZone';
import { IconVideo, IconClear } from '../Icons';

export default function VideoUploader({ file, preview, onFile, onClear }) {
  if (file) {
    return (
      <DropZone onFiles={onFile} accept={{ 'video/*': [] }} maxFiles={1}>
        <div className="file-preview-inline">
          <video src={preview} className="file-thumb" />
          <div className="file-meta">
            <div className="file-name">{file.name}</div>
            <div className="file-info">{(file.size / 1024 / 1024).toFixed(1)} MB · {file.type}</div>
          </div>
          <button className="btn-clear" onClick={e => { e.stopPropagation(); onClear(); }}>
            <IconClear /> 移除
          </button>
        </div>
      </DropZone>
    );
  }
  return (
    <DropZone onFiles={onFile} accept={{ 'video/*': ['.mp4','.avi','.mov','.mkv','.webm'] }} maxFiles={1}
      icon={<IconVideo />} text="拖拽视频到此处，或点击选择" hint="MP4 · AVI · MOV · 建议不超过 500MB" />
  );
}
