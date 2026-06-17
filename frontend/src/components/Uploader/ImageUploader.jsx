import React from 'react';
import DropZone from './DropZone';
import { IconImage, IconClear } from '../Icons';

export default function ImageUploader({ file, preview, onFile, onClear }) {
  if (file) {
    return (
      <DropZone onFiles={onFile} accept={{ 'image/*': [] }} maxFiles={1}>
        <div className="file-preview-inline">
          <img src={preview} alt="" className="file-thumb" />
          <div className="file-meta">
            <div className="file-name">{file.name}</div>
            <div className="file-info">{(file.size / 1024).toFixed(1)} KB · {file.type}</div>
          </div>
          <button className="btn-clear" onClick={e => { e.stopPropagation(); onClear(); }}>
            <IconClear /> 移除
          </button>
        </div>
      </DropZone>
    );
  }
  return (
    <DropZone onFiles={onFile} accept={{ 'image/*': ['.jpg','.jpeg','.png','.bmp','.tiff','.tif','.webp'] }} maxFiles={1}
      icon={<IconImage />} text="拖拽图片到此处，或点击选择" hint="支持 JPG · PNG · BMP · TIFF · WebP" />
  );
}
